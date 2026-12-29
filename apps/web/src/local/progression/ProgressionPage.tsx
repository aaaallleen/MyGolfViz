import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import type { ProgressionShot } from '@fsa/analytics';
import { Button, EmptyState } from '@fsa/ui';
import * as api from '../api';
import type { SessionRow, TargetRange } from '../api';
import { AddTileMenu } from './AddTileMenu';
import { MetricTile, TileControls } from './MetricTile';
import { ScopeBar } from './ScopeBar';
import { serialSaver } from './serialSaver';
import {
  DEFAULT_SCOPE, parseScope, resolveClub, SCOPE_KEY, scopeLine, sessionsForClub, shotsQueryIds, toProgressionShot, type Scope,
} from './scope';
import { SpecialTile } from './SpecialTiles';
import { DEFAULT_LAYOUT, LAYOUT_KEY, moveTile, parseLayout, TILES, type TileDef, type TileId } from './tiles';
import { withViewTransition } from './viewTransition';
import './progression.css';

const isUnauthorised = (e: unknown) => e instanceof api.ApiError && e.status === 401;
const tileDef = (id: TileId): TileDef => TILES.find((t) => t.id === id)!;
const sameLayout = (a: readonly TileId[], b: readonly TileId[]) => a.length === b.length && a.every((id, i) => id === b[i]);
const rangeKey = (club: string, metric: string) => JSON.stringify([club, metric]);

/** One club's shots for one set of sessions, with what they were fetched for. */
interface Loaded { key: string; club: string; sessions: SessionRow[]; shots: ProgressionShot[] }

export default function ProgressionPage() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [layout, setLayout] = useState<TileId[]>([]);
  const [scope, setScope] = useState<Scope>(DEFAULT_SCOPE);
  const [ranges, setRanges] = useState<TargetRange[]>([]);
  // Club + metric keys with a target range save or clear in flight.
  const [rangeBusy, setRangeBusy] = useState<ReadonlySet<string>>(new Set());
  // The latest shots answer. Its key differs from the current one while a new answer loads; it stays on screen, dimmed.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // The last layout the server confirmed. Layout and scope each save one at a time; a newer change waits.
  const confirmedLayout = useRef<TileId[]>([]);
  const [saveLayout] = useState(() => serialSaver<TileId[]>((next) => api.putSetting(LAYOUT_KEY, { tiles: next }), {
    onSaved: (next) => { confirmedLayout.current = next; },
    onFailed: () => {
      setLayout(confirmedLayout.current);
      toast.error("Couldn't save the dashboard");
    },
  }));
  // As before, a scope that fails to save isn't rolled back: the choice applies for this visit.
  const [saveScope] = useState(() => serialSaver<Scope>((next) => api.putSetting(SCOPE_KEY, next), {
    onFailed: () => toast.error("Couldn't save the dashboard"),
  }));
  // After a move or remove: the controls to focus once the new layout is on screen, by label, first usable one wins.
  const pendingFocus = useRef<string[] | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The key whose shots failed to load; the scope bar stays so the user can change scope or retry.
  const [shotsFailedKey, setShotsFailedKey] = useState<string | null>(null);
  const [shotsAttempt, setShotsAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    Promise.all([api.listSessions(), api.getSetting(LAYOUT_KEY), api.getSetting(SCOPE_KEY), api.listTargetRanges()]).then(
      ([sessions, savedLayout, savedScope, savedRanges]) => {
        if (!live) return;
        setRows(sessions);
        const parsed = parseLayout(savedLayout);
        confirmedLayout.current = parsed;
        setLayout(parsed);
        setScope(parseScope(savedScope));
        setRanges(savedRanges);
      },
      (e: unknown) => {
        // A 401 is shown by the app shell as the sign-in hint.
        if (live && !isUnauthorised(e)) setFailed(true);
      },
    );
    return () => { live = false; };
  }, [attempt]);

  const club = rows ? resolveClub(scope, rows) : null;
  const shown = useMemo(() => (rows && club ? sessionsForClub(rows, club, scope) : []), [rows, club, scope]);
  const shownIds = shown.map((s) => s.id);
  const key = club === null ? '' : JSON.stringify([club, shownIds]);

  useEffect(() => {
    if (club === null) return;
    let live = true;
    setShotsFailedKey(null);
    const sessions = shown;
    const ids = new Set(shownIds);
    const sessionIds = shotsQueryIds(scope, shown);
    api.listLibraryShots({ club, ...(sessionIds ? { sessionIds } : {}) }).then(
      // Only the answer for the current key lands: a change of key ends `live` for the older request.
      (list) => {
        if (live) setLoaded({ key, club, sessions, shots: list.filter((s) => ids.has(s.sessionId)).map(toProgressionShot) });
      },
      (e: unknown) => { if (live && !isUnauthorised(e)) setShotsFailedKey(key); },
    );
    return () => { live = false; };
    // `key` covers the club and the shown session ids.
  }, [key, attempt, shotsAttempt]);

  const changeScope = (next: Scope) => {
    setScope(next);
    saveScope(next);
  };

  /** Shows the change at once (tiles glide to their new places) and saves it. */
  const changeLayout = (next: TileId[]) => {
    withViewTransition(() => setLayout(next));
    saveLayout(next);
  };
  /** Moves a tile; focus stays on the same button, or the other move button once the tile reaches an end. */
  const moveAndFocus = (id: TileId, delta: -1 | 1) => {
    const t = tileDef(id).title;
    const [same, other] = delta < 0 ? ['earlier', 'later'] : ['later', 'earlier'];
    pendingFocus.current = [`Move ${t} ${same}`, `Move ${t} ${other}`];
    changeLayout(moveTile(layout, id, delta));
  };
  /** Removes a tile; focus goes to the next tile's Remove, else the previous tile's, else Add tile. */
  const removeAndFocus = (id: TileId) => {
    const i = layout.indexOf(id);
    const near = [layout[i + 1], layout[i - 1]].filter((x): x is TileId => x !== undefined);
    pendingFocus.current = [...near.map((x) => `Remove ${tileDef(x).title}`), 'Add tile'];
    changeLayout(layout.filter((x) => x !== id));
  };
  // Moving a focused node in the DOM drops its focus, and a removed tile takes its focus with it.
  useLayoutEffect(() => {
    const want = pendingFocus.current;
    if (!want || !root.current) return;
    pendingFocus.current = null;
    const buttons = [...root.current.querySelectorAll('button')].filter((b) => !b.disabled);
    const name = (b: HTMLButtonElement) => b.getAttribute('aria-label') ?? b.textContent?.trim();
    for (const label of want) {
      const b = buttons.find((x) => name(x) === label);
      if (b) { b.focus(); return; }
    }
  }, [layout]);

  /** Puts `range` (or none) in place of the club + metric's range on screen. */
  const placeRange = (club: string, metric: string, range: TargetRange | null) =>
    setRanges((cur) => [...cur.filter((r) => r.club !== club || r.metric !== metric), ...(range ? [range] : [])]);
  const markRangeBusy = (k: string, busy: boolean) =>
    setRangeBusy((cur) => {
      const next = new Set(cur);
      if (busy) next.add(k); else next.delete(k);
      return next;
    });
  const saveRange = (club: string, metric: string, previous: TargetRange | null, low: number | null, high: number | null) => {
    const k = rangeKey(club, metric);
    placeRange(club, metric, { id: previous?.id ?? '', club, metric, low, high, updatedAt: previous?.updatedAt ?? '' });
    markRangeBusy(k, true);
    api.putTargetRange({ club, metric, low, high })
      .then(
        (saved) => placeRange(club, metric, saved),
        () => {
          placeRange(club, metric, previous);
          toast.error("Couldn't save the target range");
        },
      )
      .finally(() => markRangeBusy(k, false));
  };
  const clearRange = (range: TargetRange) => {
    const k = rangeKey(range.club, range.metric);
    placeRange(range.club, range.metric, null);
    markRangeBusy(k, true);
    api.deleteTargetRange(range.id)
      .catch(() => {
        placeRange(range.club, range.metric, range);
        toast.error("Couldn't save the target range");
      })
      .finally(() => markRangeBusy(k, false));
  };

  if (failed) {
    return (
      <div className="prog">
        <EmptyState
          title="Couldn't load your sessions"
          body="Check that MyGolfViz is still running, then retry."
          action={<Button variant="primary" onClick={() => setAttempt((n) => n + 1)}>Retry</Button>}
        />
      </div>
    );
  }
  if (rows === null) return null;
  if (club === null) {
    return (
      <div className="prog">
        <EmptyState
          title="No sessions yet"
          body="Load one or more FlightScope CSV exports to follow a club across sessions."
          action={<Link to="/import" className="fsa-btn fsa-btn--primary fsa-touch">Load Session CSV</Link>}
        />
      </div>
    );
  }

  const shotsFailed = shotsFailedKey === key;
  const busy = loaded !== null && loaded.key !== key;
  const addTile = <AddTileMenu layout={layout} onAdd={(id) => changeLayout([...layout, id])} />;
  return (
    <div className="prog" ref={root}>
      <h1>Progression</h1>
      <ScopeBar
        rows={rows}
        club={club}
        shown={shown}
        scope={scope}
        onChange={changeScope}
        line={loaded && !shotsFailed ? scopeLine(loaded.shots, scope.shots) : null}
        lineStale={busy}
      />
      {shotsFailed ? (
        <EmptyState
          title="Couldn't load the shots"
          body="Check that MyGolfViz is still running, then retry."
          action={<Button variant="primary" onClick={() => setShotsAttempt((n) => n + 1)}>Retry</Button>}
        />
      ) : loaded && (layout.length === 0 ? (
        <EmptyState title="No tiles on the dashboard" body="Add tiles to follow this club across sessions." action={addTile} />
      ) : (
        <>
          <div className="prog-toolbar">
            {addTile}
            <Button disabled={sameLayout(layout, DEFAULT_LAYOUT)} onClick={() => changeLayout([...DEFAULT_LAYOUT])}>
              Reset to default
            </Button>
          </div>
          <div className={`prog-grid${busy ? ' progression__grid--loading' : ''}`} aria-busy={busy}>
            {layout.map((id, i) => {
              const def = tileDef(id);
              const controls = (
                <TileControls
                  title={def.title}
                  first={i === 0}
                  last={i === layout.length - 1}
                  onMove={(delta) => moveAndFocus(id, delta)}
                  onRemove={() => removeAndFocus(id)}
                />
              );
              if (def.kind === 'metric' || def.kind === 'accuracy' || def.kind === 'variation') {
                const metric = def.metric!;
                const range = ranges.find((r) => r.club === loaded.club && r.metric === metric) ?? null;
                const rangeEditor = def.kind === 'variation' ? undefined : {
                  save: (low: number | null, high: number | null) => saveRange(loaded.club, metric, range, low, high),
                  clear: () => { if (range) clearRange(range); },
                  busy: rangeBusy.has(rangeKey(loaded.club, metric)),
                };
                return (
                  <MetricTile
                    key={id}
                    def={def}
                    sessions={loaded.sessions}
                    shots={loaded.shots}
                    scope={scope}
                    range={range}
                    controls={controls}
                    rangeEditor={rangeEditor}
                  />
                );
              }
              return (
                <SpecialTile key={id} def={def} rows={rows} sessions={loaded.sessions} shots={loaded.shots} scope={scope} controls={controls} onScope={changeScope} />
              );
            })}
          </div>
        </>
      ))}
    </div>
  );
}
