from __future__ import annotations

import json
import os
import signal
import sqlite3
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from alembic import command
from fastapi.testclient import TestClient

from mygolfviz_api import migrate
from mygolfviz_api.app import create_app
from mygolfviz_api.config import DataLock, Settings

FIX = Path(__file__).resolve().parents[3] / "fixtures" / "flightscope"
TOKEN = "lifecycle-token"


def spawn(tmp_path, *extra, stdin=None):
    return subprocess.Popen(
        [sys.executable, "-m", "mygolfviz_api", "--data-dir", str(tmp_path), "--port", "0", *extra],
        stdin=stdin,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env={**os.environ, "MYGOLFVIZ_TOKEN": TOKEN},
    )


def stop(p):
    if p.poll() is None:
        p.kill()
    p.wait(timeout=10)
    for stream in (p.stdin, p.stdout, p.stderr):
        if stream is not None:
            stream.close()


def wait_healthy(port):
    # The port line is printed before uvicorn installs its signal handlers.
    deadline = time.time() + 10
    while True:
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/api/v1/health", timeout=2).close()
            return
        except OSError:
            if time.time() > deadline:
                raise
            time.sleep(0.1)


def assert_lock_free(tmp_path):
    with DataLock(tmp_path):
        pass


def import_one(port):
    name = "FlightScope Golf Session Sept 19 2022"
    entry = json.loads((FIX / "payloads" / f"{name}.json").read_text())
    entry["field"] = "file0"
    entry["acceptCrossSessionDuplicate"] = False
    manifest = {
        "destination": {
            "newSession": {"name": "Range day", "date": "2022-09-19", "notes": "", "handedness": "right"}
        },
        "files": [entry],
    }
    # Build the multipart body by hand to avoid a third-party HTTP client in the subprocess test.
    boundary = "xBOUNDARYx"
    csv = (FIX / f"{name}.csv").read_bytes()
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="manifest"\r\n\r\n{json.dumps(manifest)}\r\n'
        f'--{boundary}\r\nContent-Disposition: form-data; name="file0"; filename="{name}.csv"\r\n'
        "Content-Type: text/csv\r\n\r\n"
    ).encode() + csv + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/api/v1/imports",
        data=body,
        headers={
            "X-MyGolfViz-Token": TOKEN,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as r:
        assert r.status == 200


def test_sigterm_exits_cleanly_and_checkpoints(tmp_path):
    p = spawn(tmp_path)
    try:
        port = json.loads(p.stdout.readline())["port"]
        import_one(port)
        p.send_signal(signal.SIGTERM)
        assert p.wait(timeout=5) == 0
        wal = tmp_path / "mygolfviz.sqlite3-wal"
        assert not wal.exists() or wal.stat().st_size == 0
        assert_lock_free(tmp_path)
    finally:
        stop(p)


def test_single_sigint_exits_0(tmp_path):
    p = spawn(tmp_path)
    try:
        wait_healthy(json.loads(p.stdout.readline())["port"])
        p.send_signal(signal.SIGINT)
        assert p.wait(timeout=5) == 0
    finally:
        stop(p)


def test_double_sigint_exits(tmp_path):
    p = spawn(tmp_path)
    try:
        wait_healthy(json.loads(p.stdout.readline())["port"])
        p.send_signal(signal.SIGINT)
        p.send_signal(signal.SIGINT)
        p.wait(timeout=5)
    finally:
        stop(p)


def test_exits_when_stdin_closes(tmp_path):
    p = spawn(tmp_path, "--exit-with-stdin", stdin=subprocess.PIPE)
    try:
        json.loads(p.stdout.readline())
        p.stdin.close()
        assert p.wait(timeout=5) == 0
        assert_lock_free(tmp_path)
    finally:
        stop(p)


def test_stdin_flag_absent_keeps_running(tmp_path):
    p = spawn(tmp_path, stdin=subprocess.PIPE)
    try:
        json.loads(p.stdout.readline())
        p.stdin.close()
        time.sleep(1)
        assert p.poll() is None
        p.terminate()
        assert p.wait(timeout=5) == 0
    finally:
        stop(p)


def test_lock_held_exits_3(tmp_path):
    with DataLock(tmp_path):
        p = spawn(tmp_path)
        try:
            out, err = p.communicate(timeout=10)
        finally:
            stop(p)
    assert p.returncode == 3
    assert "MyGolfViz is already running with this data folder" in err
    assert out == ""


def test_startup_failure_exits_4_and_logs(tmp_path):
    (tmp_path / "mygolfviz.sqlite3").write_text("not a database")
    p = spawn(tmp_path)
    try:
        out, err = p.communicate(timeout=20)
    finally:
        stop(p)
    assert p.returncode == 4
    assert out == ""
    assert "MyGolfViz couldn't start" in err
    log = (tmp_path / "logs" / "mygolfviz-api.log").read_text()
    assert "migration failed" in log
    assert "Traceback (most recent call last)" in log
    assert_lock_free(tmp_path)


def test_migration_backup_path_logged(tmp_path):
    settings = Settings(data_dir=tmp_path, token="t", allowed_hosts=("testserver",))
    command.stamp(migrate.make_config(settings), "base")
    con = sqlite3.connect(tmp_path / "mygolfviz.sqlite3")
    con.execute("create table legacy (x integer)")
    con.commit()
    con.close()
    (tmp_path / "logs").mkdir(exist_ok=True)
    with TestClient(create_app(settings)):
        pass
    log = (tmp_path / "logs" / "mygolfviz-api.log").read_text()
    marker = "migration backup written to "
    assert marker in log
    path = Path(log.split(marker, 1)[1].splitlines()[0].strip())
    assert path.exists()


def make_stale_db(tmp_path):
    """A database whose schema is older than the app's, so startup has to upgrade it."""
    settings = Settings(data_dir=tmp_path, token="t")
    command.stamp(migrate.make_config(settings), "base")


def spawn_slow_upgrade(tmp_path, delay_ms, *extra, stdin=None):
    make_stale_db(tmp_path)
    return subprocess.Popen(
        [sys.executable, "-m", "mygolfviz_api", "--data-dir", str(tmp_path), "--port", "0", *extra],
        stdin=stdin,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env={**os.environ, "MYGOLFVIZ_TOKEN": TOKEN, "MYGOLFVIZ_TEST_MIGRATION_DELAY_MS": str(delay_ms)},
    )


def test_announces_an_upgrade_before_the_port_line(tmp_path):
    p = spawn_slow_upgrade(tmp_path, 0)
    try:
        assert json.loads(p.stdout.readline()) == {"status": "migrating"}
        port = json.loads(p.stdout.readline())["port"]
        wait_healthy(port)
    finally:
        stop(p)


def test_no_announcement_for_a_new_database(tmp_path):
    p = spawn(tmp_path)
    try:
        assert "port" in json.loads(p.stdout.readline())
    finally:
        stop(p)


def test_sigterm_during_an_upgrade_finishes_it_then_exits_cleanly(tmp_path):
    p = spawn_slow_upgrade(tmp_path, 1500)
    try:
        assert json.loads(p.stdout.readline()) == {"status": "migrating"}
        p.send_signal(signal.SIGTERM)
        assert p.wait(timeout=10) == 0
        assert p.stdout.read() == ""  # never started serving
        assert migrate.current_revision(Settings(data_dir=tmp_path, token="t")) == "0001"
        assert_lock_free(tmp_path)
    finally:
        stop(p)


def test_stdin_closing_during_an_upgrade_exits_cleanly(tmp_path):
    p = spawn_slow_upgrade(tmp_path, 1500, "--exit-with-stdin", stdin=subprocess.PIPE)
    try:
        assert json.loads(p.stdout.readline()) == {"status": "migrating"}
        p.stdin.close()
        assert p.wait(timeout=10) == 0
        assert_lock_free(tmp_path)
    finally:
        stop(p)


def test_sigterm_right_after_the_port_line_exits_cleanly(tmp_path):
    # Before uvicorn installs its handlers; this used to kill the process outright.
    for _ in range(3):
        p = spawn(tmp_path)
        try:
            json.loads(p.stdout.readline())
            p.send_signal(signal.SIGTERM)
            assert p.wait(timeout=10) == 0
            assert_lock_free(tmp_path)
        finally:
            stop(p)


def test_early_exits_with_stdin_open_keep_their_exit_code(tmp_path):
    # The Mac app keeps stdin open. Exiting while the stdin watcher is blocked
    # in a read must not crash the interpreter on its way out.
    with DataLock(tmp_path):
        p = spawn(tmp_path, "--exit-with-stdin", stdin=subprocess.PIPE)
        try:
            p.wait(timeout=10)
            err = p.stderr.read()
        finally:
            stop(p)
    assert p.returncode == 3
    assert "Fatal Python error" not in err

    (tmp_path / "mygolfviz.sqlite3").write_text("not a database")
    p = spawn(tmp_path, "--exit-with-stdin", stdin=subprocess.PIPE)
    try:
        p.wait(timeout=20)
        err = p.stderr.read()
    finally:
        stop(p)
    assert p.returncode == 4
    assert "Fatal Python error" not in err


def test_sigterm_with_stdin_open_exits_cleanly(tmp_path):
    p = spawn(tmp_path, "--exit-with-stdin", stdin=subprocess.PIPE)
    try:
        wait_healthy(json.loads(p.stdout.readline())["port"])
        p.send_signal(signal.SIGTERM)
        assert p.wait(timeout=10) == 0
        assert "Fatal Python error" not in p.stderr.read()
    finally:
        stop(p)


def test_second_sigint_during_an_upgrade_aborts_at_once(tmp_path):
    p = spawn_slow_upgrade(tmp_path, 20000)
    try:
        assert json.loads(p.stdout.readline()) == {"status": "migrating"}
        p.send_signal(signal.SIGINT)
        time.sleep(0.2)
        p.send_signal(signal.SIGINT)
        p.wait(timeout=5)  # well before the 20 s upgrade would finish
        assert_lock_free(tmp_path)
    finally:
        stop(p)


# --- Startup exit codes and the token warning, run in-process with the server stubbed ---

import pytest  # noqa: E402

from mygolfviz_api import __main__ as entry  # noqa: E402
from mygolfviz_api import config as config_mod  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture
def quiet_main(monkeypatch):
    """main() without the process-wide signal handlers, and with a server that returns at once."""
    monkeypatch.setattr(entry, "_install_early_stop", lambda stop: None)
    monkeypatch.setattr(entry._Server, "run", lambda self, sockets=None: None)
    return lambda tmp_path: entry.main(["--data-dir", str(tmp_path), "--port", "0"])


def test_a_token_from_the_environment_is_warned_about_without_its_value(tmp_path, monkeypatch, capsys, quiet_main):
    monkeypatch.setenv("MYGOLFVIZ_TOKEN", "s3cret-value")
    assert quiet_main(tmp_path) == 0
    err = capsys.readouterr().err
    assert "MYGOLFVIZ_TOKEN" in err
    assert "s3cret-value" not in err


def test_no_token_warning_without_the_variable(tmp_path, monkeypatch, capsys, quiet_main):
    monkeypatch.delenv("MYGOLFVIZ_TOKEN", raising=False)
    assert quiet_main(tmp_path) == 0
    assert "MYGOLFVIZ_TOKEN" not in capsys.readouterr().err


def test_npm_run_local_runs_the_backend_without_the_token_variable():
    script = json.loads((ROOT / "package.json").read_text())["scripts"]["local"]
    assert "env -u MYGOLFVIZ_TOKEN uv run" in script


def test_a_data_folder_that_cannot_be_made_exits_4(tmp_path):
    blocker = tmp_path / "file"
    blocker.write_text("x")
    r = subprocess.run(
        [sys.executable, "-m", "mygolfviz_api", "--data-dir", str(blocker / "data"), "--port", "0"],
        capture_output=True, text=True, timeout=20, env={**os.environ, "MYGOLFVIZ_TOKEN": TOKEN},
    )
    assert r.returncode == 4
    assert r.stdout == ""
    assert "MyGolfViz couldn't start" in r.stderr


def test_a_lock_error_other_than_already_running_exits_4(tmp_path, monkeypatch, capsys, quiet_main):
    def boom(self):
        raise PermissionError("no lock for you")

    monkeypatch.setattr(config_mod.DataLock, "__enter__", boom)
    assert quiet_main(tmp_path) == 4
    assert "MyGolfViz couldn't start" in capsys.readouterr().err


@pytest.mark.parametrize("failure", [RuntimeError("server blew up"), SystemExit(3)])
def test_a_failure_after_the_port_line_exits_4_and_frees_the_lock(tmp_path, monkeypatch, capsys, quiet_main, failure):
    def run(self, sockets=None):
        raise failure

    monkeypatch.setattr(entry._Server, "run", run)
    assert quiet_main(tmp_path) == 4
    out, err = capsys.readouterr()
    assert '"port"' in out
    assert "MyGolfViz stopped" in err
    assert_lock_free(tmp_path)


def test_a_failure_setting_up_the_server_after_the_port_line_exits_4(tmp_path, monkeypatch, capsys, quiet_main):
    def boom(settings):
        raise OSError("log folder is read-only")

    monkeypatch.setattr(entry, "attach_log_handler", boom)
    assert quiet_main(tmp_path) == 4
    out, err = capsys.readouterr()
    assert '"port"' in out
    assert "MyGolfViz stopped: log folder is read-only" in err
    assert_lock_free(tmp_path)
