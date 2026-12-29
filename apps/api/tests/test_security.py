def test_api_needs_token(anon):
    assert anon.get("/api/v1/sessions").status_code == 401
    assert anon.get("/api/v1/sessions").json() == {"detail": "Not authorised"}


def test_wrong_token_rejected(anon):
    r = anon.get("/api/v1/sessions", headers={"X-MyGolfViz-Token": "nope"})
    assert r.status_code == 401


def test_header_token_ok(client):
    assert client.get("/api/v1/sessions").status_code != 401


def test_token_exchange_sets_cookie(anon):
    r = anon.get("/?token=t", follow_redirects=False)
    assert r.status_code == 303
    assert r.headers["location"] == "/"
    cookie = r.headers["set-cookie"].lower()
    assert "mygolfviz_token_8765=t" in cookie
    assert "httponly" in cookie
    assert "samesite=strict" in cookie
    assert "path=/" in cookie
    assert anon.get("/api/v1/sessions").status_code == 200


def test_token_exchange_wrong_token(anon):
    assert anon.get("/?token=bad", follow_redirects=False).status_code == 401


def test_wrong_host(anon):
    r = anon.get("/api/v1/health", headers={"Host": "evil.example:8765"})
    assert r.status_code == 421
    assert r.json() == {"detail": "Wrong host"}


def test_health_open(anon):
    assert anon.get("/api/v1/health").status_code == 200


def _asgi_scope(kind: str) -> dict:
    return {"type": kind, "path": "/api/v1/sessions", "headers": [(b"host", b"testserver")]}


def test_websocket_scope_rejected():
    import asyncio

    from mygolfviz_api.security import SecurityMiddleware

    async def inner(scope, receive, send):
        raise AssertionError("inner app must not be reached")

    sent: list[dict] = []

    async def receive():
        return {"type": "websocket.connect"}

    async def send(message):
        sent.append(message)

    mw = SecurityMiddleware(inner, "t", ("testserver",))
    asyncio.run(mw(_asgi_scope("websocket"), receive, send))
    assert sent == [{"type": "websocket.close", "code": 1008}]


def test_lifespan_scope_passes_through():
    import asyncio

    from mygolfviz_api.security import SecurityMiddleware

    seen: list[str] = []

    async def inner(scope, receive, send):
        seen.append(scope["type"])

    mw = SecurityMiddleware(inner, "t", ("testserver",))
    asyncio.run(mw({"type": "lifespan"}, None, None))
    assert seen == ["lifespan"]


def test_the_token_cookie_is_named_for_the_port(tmp_path):
    from fastapi.testclient import TestClient

    from mygolfviz_api.app import create_app
    from mygolfviz_api.config import Settings

    settings = Settings(data_dir=tmp_path, token="t", port=9001, allowed_hosts=("testserver",))
    with TestClient(create_app(settings)) as c:
        r = c.get("/?token=t", follow_redirects=False)
        assert r.headers["set-cookie"].startswith("mygolfviz_token_9001=t;")
        assert c.get("/api/v1/sessions").status_code == 200
    with TestClient(create_app(settings)) as other:
        # Another backend's cookie (another port) is not this one's sign-in.
        other.cookies.set("mygolfviz_token_8765", "t")
        assert other.get("/api/v1/sessions").status_code == 401
