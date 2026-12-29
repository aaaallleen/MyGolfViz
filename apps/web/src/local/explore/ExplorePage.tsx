import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router';
import { correlate, finiteValue, movesWith, pairsOf, pickShots, spearman, summarize } from '@fsa/analytics';
import { fieldDef, formatMeasurement, formatSessionDate, MEASUREMENT_KEYS, type MeasurementKey } from '@fsa/domain';
import { Button, EmptyState, SegmentedControl, SelectField } from '@fsa/ui';
import { CLUB, metricScale, ScatterPlot, sessionColor, type MetricScale, type ScatterPoint } from '@fsa/visualizations';
import { toast } from 'sonner';
import { useWorkingSet } from '../../state/store';
import * as api from '../api';
import type { LibraryShot, SessionRow } from '../api';
import { setSearch } from '../compare/compareState';
import { ScopeBar } from '../progression/ScopeBar';
import { resolveClub, scopeLine, sessionsForClub, shotsQueryIds } from '../progression/scope';
import { ExploreMatrix } from './ExploreMatrix';
import { ExploreNumbers } from './ExploreNumbers';
import {
  brushPicked, exploreClub, LIST_SECTIONS, parseView, PRESETS, presetOf, rememberedView, rememberView, toExploreShot, togglePicked,
  toScope, viewSearch, withScope, type ExploreShot, type ExploreShow, type ExploreView,
} from './exploreView';
import { MovesWithList } from './MovesWithList';
import { PROBLEMS, type ProblemId } from './problems';
import { ShotMenu, type MenuAnchor } from './ShotMenu';
import { basisLine, countLine, metricName, tickText, trendStep, undrawnLine } from './words';
import './explore.css';

const isUnauthorised = (e: unknown) => e instanceof api.ApiError && e.status === 401;
const METRIC_OPTIONS = MEASUREMENT_KEYS.map((k) => ({ value: k, label: fieldDef(k).label }));
const COLOR_OPTIONS = [{ value: 'none', label: 'None' }, { value: 'session', label: 'Session' }, ...METRIC_OPTIONS];
const SHOW_OPTIONS: { value: ExploreShow; label: string }[] = [{ value: 'plot', label: 'Plot' }, { value: 'matrix', label: 'Matrix' }];
const PROBLEM_OPTIONS = PROBLEMS.map((p) => ({ value: p.id, label: p.label }));
const dateOf = (date: string | null) => formatSessionDate(date, { setByYou: false });
/** Compare shows up to four shots. */
const COMPARE_MAX = 4;

/** One club's shots for one set of sessions, with what they were fetched for. */
interface Loaded { key: string; club: string; sessions: SessionRow[]; shots: LibraryShot[] }

export default function ExplorePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const view = useMemo(() => parseView(new URLSearchParams(location.search)), [location.search]);
  // Picked shots, in pick order. Not saved: they last while the page is open.
  const [picked, setPicked] = useState<string[]>([]);
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The latest shots answer. Its key differs from the current one while a new answer loads; it stays on screen, dimmed.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [shotsFailedKey, setShotsFailedKey] = useState<string | null>(null);
  const [shotsAttempt, setShotsAttempt] = useState(0);
  const ws = useWorkingSet();
  // Exclusions saved from here for sessions the app doesn't have open, by shot id, until the next answer has them.
  const [overrides, setOverrides] = useState<Readonly<Record<string, boolean>>>({});
  const [menu, setMenu] = useState<{ id: string; anchor: MenuAnchor } | null>(null);

  useEffect(() => {
    let live = true;
    setFailed(false);
    api.listSessions().then(
      (sessions) => { if (live) setRows(sessions); },
      (e: unknown) => {
        // A 401 is shown by the app shell as the sign-in hint.
        if (live && !isUnauthorised(e)) setFailed(true);
      },
    );
    return () => { live = false; };
  }, [attempt]);

  const club = rows ? resolveClub(toScope({ ...view, club: exploreClub(view.club, rows) }), rows) : null;
  const scope = toScope({ ...view, club });
  const shown = useMemo(() => (rows && club ? sessionsForClub(rows, club, scope) : []), [rows, club, scope.last, scope.picked?.join(',')]);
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
      (list) => { if (live) setLoaded({ key, club, sessions, shots: list.filter((s) => ids.has(s.sessionId)) }); },
      (e: unknown) => { if (live && !isUnauthorised(e)) setShotsFailedKey(key); },
    );
    return () => { live = false; };
    // `key` covers the club and the shown session ids.
  }, [key, shotsAttempt]);

  // Picks last until Clear, or until their shot is no longer loaded (another club, or sessions without it). Another
  // pair, Stock only or an exclusion only hides them: they come back on a view that has them.
  const loadedIds = loaded ? loaded.shots.map((s) => s.id).join(',') : null;
  useEffect(() => {
    if (!loaded) return;
    const ids = new Set(loaded.shots.map((s) => s.id));
    setPicked((cur) => {
      const kept = cur.filter((id) => ids.has(id));
      return kept.length === cur.length ? cur : kept;
    });
  }, [loadedIds]);

  // A matrix cell opens the plot; the cell is gone, so focus goes to the Show control rather than the page.
  const focusShow = useRef(false);
  const controls = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusShow.current || view.show !== 'plot') return;
    focusShow.current = false;
    controls.current?.querySelector<HTMLElement>('[aria-label="Show"] [aria-pressed="true"]')?.focus();
  }, [view.show]);

  // Remember what's shown for the Explore tab.
  useEffect(() => {
    if (location.search !== '') rememberView(location.search);
  }, [location.search]);
  // A nav click (PUSH) to bare /explore reopens the last view; Back, Forward and reload (POP) don't.
  // It runs once per location, so it never fights a later change on the same page.
  useEffect(() => {
    if (location.search !== '' || navigationType !== 'PUSH') return;
    const last = rememberedView();
    if (last) navigate({ pathname: location.pathname, search: last }, { replace: true });
  }, [location.key]);

  /** Shows another view; the resolved club goes in the URL so the link reopens the same club. */
  const go = (next: ExploreView) => navigate({ pathname: location.pathname, search: viewSearch(next) });
  const base: ExploreView = { ...view, club };

  if (failed) {
    return (
      <div className="explore">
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
      <div className="explore">
        <EmptyState
          title="No sessions yet"
          body="Load one or more FlightScope CSV exports to see how your measurements move together."
          action={<Link to="/import" className="fsa-btn fsa-btn--primary fsa-touch">Load Session CSV</Link>}
        />
      </div>
    );
  }

  const shotsFailed = shotsFailedKey === key;
  const busy = loaded !== null && loaded.key !== key;
  // The open session's exclusions live in the store (its pages and its saving use them); the rest come from the
  // shots answer, with this page's own saves on top.
  const storeHolds = (sessionId: string) => ws.sessionId === sessionId && ws.workingSet !== null;
  const shots: ExploreShot[] = loaded
    ? loaded.shots.map((s) => toExploreShot(s, storeHolds(s.sessionId) ? ws.excludedIds.has(s.id) : overrides[s.id] ?? s.excluded))
    : [];
  const setExcluded = (shot: ExploreShot, excluded: boolean) => {
    if (storeHolds(shot.sessionId)) {
      // The store's session sync saves it once, and rolls it back with a message if that fails.
      ws.setExcluded(shot.id, excluded);
      return;
    }
    setOverrides((cur) => ({ ...cur, [shot.id]: excluded }));
    api.patchExclusions(shot.sessionId, excluded ? { exclude: [shot.id], include: [] } : { exclude: [], include: [shot.id] }).catch(() => {
      // Undo only this change; a newer one for the shot stands.
      setOverrides((cur) => {
        if (cur[shot.id] !== excluded) return cur;
        const next = { ...cur };
        delete next[shot.id];
        return next;
      });
      toast.error("Couldn't save exclusions");
    });
  };
  const menuShot = menu ? shots.find((s) => s.id === menu.id) ?? null : null;
  const preset = presetOf(view.x, view.y);

  return (
    <div className="explore" ref={root}>
      <h1>Explore</h1>
      <ScopeBar
        rows={rows}
        club={club}
        shown={shown}
        scope={scope}
        onChange={(next) => go(withScope(base, next))}
        line={loaded && !shotsFailed ? scopeLine(shots, view.shots) : null}
        lineStale={busy}
        showBand={false}
      />
      <div className="explore-controls" ref={controls}>
        <SegmentedControl<ExploreShow> label="Show" options={SHOW_OPTIONS} value={view.show} onChange={(show) => go({ ...base, show })} />
        {view.show === 'matrix' && (
          <SegmentedControl<ProblemId> label="Problem" options={PROBLEM_OPTIONS} value={view.problem} onChange={(problem) => go({ ...base, problem })} />
        )}
        {view.show === 'plot' && (
          <>
            <SelectField
              label="Preset"
              value={preset?.id ?? 'custom'}
              options={[...PRESETS.map((p) => ({ value: p.id, label: p.label })), ...(preset ? [] : [{ value: 'custom', label: 'Custom' }])]}
              onChange={(id) => {
                const p = PRESETS.find((q) => q.id === id);
                if (p) go({ ...base, x: p.x, y: p.y });
              }}
            />
            <SelectField label="X" value={view.x} options={METRIC_OPTIONS} onChange={(v) => go({ ...base, x: v as MeasurementKey })} />
            <SelectField label="Y" value={view.y} options={METRIC_OPTIONS} onChange={(v) => go({ ...base, y: v as MeasurementKey })} />
            <SelectField label="Colour" value={view.color} options={COLOR_OPTIONS} onChange={(v) => go({ ...base, color: v as ExploreView['color'] })} />
          </>
        )}
      </div>
      {shotsFailed ? (
        <EmptyState
          title="Couldn't load the shots"
          body="Check that MyGolfViz is still running, then retry."
          action={<Button variant="primary" onClick={() => setShotsAttempt((n) => n + 1)}>Retry</Button>}
        />
      ) : loaded && view.show === 'matrix' ? (
        <ExploreMatrix view={view} shots={shots} busy={busy} picked={picked} setPicked={setPicked}
          onOpen={(x, y) => { focusShow.current = true; go({ ...base, x, y, show: 'plot' }); }} />
      ) : loaded && (
        <ExploreBody view={view} sessions={loaded.sessions} shots={shots} busy={busy} picked={picked} setPicked={setPicked}
          onMenu={(id, anchor) => setMenu({ id, anchor })} />
      )}
      <ShotMenu
        shot={menuShot}
        anchor={menuShot ? menu!.anchor : null}
        onClose={() => setMenu(null)}
        onSetExcluded={(excluded) => { if (menuShot) setExcluded(menuShot, excluded); setMenu(null); }}
        fallbackFocus={() => root.current?.querySelector<HTMLElement>('.explore-plot [role="button"][tabindex="0"]') ?? null}
        onInspect={() => {
          if (!menuShot) return;
          setMenu(null);
          navigate(`/sessions/${encodeURIComponent(menuShot.sessionId)}/inspect?shot=${encodeURIComponent(menuShot.id)}`);
        }}
      />
    </div>
  );
}

interface BodyProps {
  view: ExploreView;
  sessions: readonly SessionRow[];
  shots: readonly ExploreShot[];
  busy: boolean;
  picked: readonly string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  onMenu(id: string, anchor: MenuAnchor): void;
}

function ExploreBody({ view, sessions, shots, busy, picked, setPicked, onMenu }: BodyProps) {
  const { x, y, color } = view;
  const scoped = pickShots(shots, view.shots);
  const pairs = pairsOf(scoped, x, y);
  const pairById = new Map(pairs.map((p) => [p.id, p]));
  const drawn = scoped.filter((s) => pairById.has(s.id));
  // The picked shots drawn here; the rest (another pair, Stock only, excluded) stay picked for when they're drawn again.
  const active = picked.filter((id) => pairById.has(id));
  const undrawn = picked.length - active.length;

  const xLabel = fieldDef(x).label, yLabel = fieldDef(y).label;
  const count = <p className="explore-count">{countLine(drawn.length, scoped.length)}</p>;
  if (drawn.length === 0) {
    return (
      <>
        {count}
        <EmptyState title={`No shots have both ${xLabel} and ${yLabel}`} body="Try other measurements or more sessions." />
      </>
    );
  }

  const pickedSet = new Set(active);
  const basis = active.length > 0 ? drawn.filter((s) => pickedSet.has(s.id)) : drawn;
  const basisPairs = basis.map((s) => pairById.get(s.id)!);
  const corr = correlate(basisPairs);
  const xs = basisPairs.map((p) => p.x);
  const span = summarize(xs);
  const trend = corr.slope !== null && corr.intercept !== null && span.min !== null && span.max !== null
    ? { slope: corr.slope, intercept: corr.intercept, from: span.min, to: span.max }
    : null;
  const line = basisLine(active.length, drawn.length);
  const sections = LIST_SECTIONS.map((s) => ({ title: s.title, rows: movesWith(basis, y, s.keys) }));
  const excludedIncluded = view.shots === 'all' ? basis.filter((s) => s.excluded).length : 0;

  const sessionIndex = new Map(sessions.map((s, i) => [s.id, i]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const colorKey = color !== 'none' && color !== 'session' ? color : null;
  const scale: MetricScale | null = colorKey
    ? metricScale(drawn.flatMap((s) => { const v = finiteValue(s.m, colorKey); return v === null ? [] : [v]; }), fieldDef(colorKey).direction !== null)
    : null;
  const missingColor = colorKey ? drawn.some((s) => finiteValue(s.m, colorKey) === null) : false;

  const points: ScatterPoint[] = drawn.map((s) => {
    const p = pairById.get(s.id)!;
    const session = sessionById.get(s.sessionId);
    const where = session ? `${session.name} · ${dateOf(session.date)}` : '';
    const cv = colorKey ? finiteValue(s.m, colorKey) : null;
    const fill = color === 'none' ? CLUB
      : color === 'session' ? sessionColor(sessionIndex.get(s.sessionId) ?? 0)
      : cv === null || scale === null ? null : scale.color(cv);
    const xText = `${xLabel} ${formatMeasurement(x, p.x)}`, yText = `${yLabel} ${formatMeasurement(y, p.y)}`;
    return {
      id: s.id, x: p.x, y: p.y, color: fill, excluded: s.excluded,
      label: `Shot ${s.label}${session ? `, ${session.name}, ${dateOf(session.date)}` : ''}: ${xText}, ${yText}${s.excluded ? ', excluded' : ''}`,
      tooltip: [
        where,
        `Shot ${s.label}${s.excluded ? ' · excluded' : ''}`,
        xText,
        yText,
        ...(colorKey ? [`${fieldDef(colorKey).label} ${formatMeasurement(colorKey, cv)}`] : []),
      ].filter((t) => t !== ''),
    };
  });

  return (
    <div className={`explore-body${busy ? ' explore-body--loading' : ''}`} aria-busy={busy}>
      <div className="explore-plot">
        {count}
        {color === 'session' && (
          <ul className="explore-legend" aria-label="Colour by session">
            {sessions.map((s, i) => (
              <li key={s.id}><span className="explore-legend__swatch" style={{ background: sessionColor(i) }} />{`${s.name} · ${dateOf(s.date)}`}</li>
            ))}
          </ul>
        )}
        {colorKey && (
          <div className="explore-legend__scale" role="group" aria-label={`Colour by ${metricName(colorKey)}`}>
            {scale && (
              <>
                <span>{formatMeasurement(colorKey, scale.lo)}</span>
                {scale.kind === 'diverging' ? (
                  // Symmetric around 0, so 0 sits between two half ramps.
                  <>
                    <span className="explore-legend__ramp explore-legend__ramp--half explore-legend__ramp--neg"
                      style={{ background: `linear-gradient(to right, ${scale.stops[0]}, ${scale.stops[1]})` }} />
                    <span>{formatMeasurement(colorKey, 0)}</span>
                    <span className="explore-legend__ramp explore-legend__ramp--half explore-legend__ramp--pos"
                      style={{ background: `linear-gradient(to right, ${scale.stops[1]}, ${scale.stops[2]})` }} />
                  </>
                ) : (
                  <span className="explore-legend__ramp" style={{ background: `linear-gradient(to right, ${scale.stops.join(', ')})` }} />
                )}
                <span>{formatMeasurement(colorKey, scale.hi)}</span>
              </>
            )}
            {missingColor && <span><span className="explore-legend__hollow" />{`No ${metricName(colorKey)}`}</span>}
          </div>
        )}
        <div className="explore-pick">
          <p className="explore-pick__hint">
            Click dots to pick them, or drag a box. Shift-drag adds to the pick. Keys: arrows move between dots, Enter picks,
            Shift+F10 opens a shot's menu.
          </p>
          <Button disabled={picked.length === 0} onClick={() => setPicked([])}>Clear</Button>
          {active.length >= 1 && active.length <= COMPARE_MAX && (
            <Link className="fsa-btn fsa-btn--secondary fsa-touch"
              to={{ pathname: '/compare', search: setSearch({ a: active[0]!, b: active[1] ?? null, extra: active.slice(2) }) }}>
              Open in Compare
            </Link>
          )}
          {active.length > COMPARE_MAX && <p className="explore-pick__hint">{`Pick up to ${COMPARE_MAX} shots to open them in Compare`}</p>}
          {undrawn > 0 && <p className="explore-pick__hint explore-pick__undrawn">{undrawnLine(undrawn)}</p>}
        </div>
        <ScatterPlot
          points={points}
          xTitle={xLabel}
          yTitle={yLabel}
          tick={{ x: (v) => tickText(x, v), y: (v) => tickText(y, v) }}
          picked={active}
          trend={trend}
          ariaLabel={`${xLabel} against ${yLabel}, one dot per shot`}
          onToggle={(id) => setPicked(togglePicked(picked, id))}
          onBrush={(ids, additive) => setPicked(brushPicked(picked, ids, additive))}
          onMenu={onMenu}
        />
      </div>
      <div className="explore-side">
        <ExploreNumbers x={x} y={y} basis={line} corr={corr} rho={corr.r === null ? null : spearman(basisPairs)} step={trendStep(xs)} excludedIncluded={excludedIncluded} />
        <MovesWithList y={y} basis={line} n={basis.length} sections={sections} />
      </div>
    </div>
  );
}
