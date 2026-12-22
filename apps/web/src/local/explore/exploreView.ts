import type { ShotsChoice } from '@fsa/analytics';
import { compareClubs, FIELD_DEFS, MEASUREMENT_KEYS, type MeasurementKey, type Measurements } from '@fsa/domain';
import type { LibraryShot, SessionRow } from '../api';
import { clubsInLibrary, DEFAULT_SCOPE, type Scope, type SessionsChoice } from '../progression/scope';
import { PROBLEM_IDS, type ProblemId } from './problems';

/** What the dots are coloured by: nothing, their session, or a measurement's value. */
export type ColorBy = 'none' | 'session' | MeasurementKey;

/** The plot of one pair, or one problem's matrix. */
export type ExploreShow = 'plot' | 'matrix';

/** Everything the Explore page shows, kept in its URL. Picked shots are not part of it. */
export interface ExploreView {
  club: string | null;
  last: SessionsChoice;
  /** Hand-picked sessions; null for the last N. */
  picked: string[] | null;
  shots: ShotsChoice;
  x: MeasurementKey;
  y: MeasurementKey;
  color: ColorBy;
  show: ExploreShow;
  /** The matrix's problem; kept in Plot too, so Matrix returns to it. */
  problem: ProblemId;
}

export const DEFAULT_VIEW: ExploreView = { club: null, last: 6, picked: null, shots: 'all', x: 'ftp', y: 'spinAxis', color: 'none', show: 'plot', problem: 'direction' };

export interface Preset { id: string; label: string; x: MeasurementKey; y: MeasurementKey }

export const PRESETS: readonly Preset[] = [
  { id: 'slice', label: 'Slice diagnosis', x: 'ftp', y: 'spinAxis' },
  { id: 'start-direction', label: 'Start direction', x: 'ftt', y: 'launchH' },
  { id: 'gear-h', label: 'Horizontal gear effect', x: 'impactLateral', y: 'spinAxis' },
  { id: 'gear-v', label: 'Vertical gear effect', x: 'impactVertical', y: 'spin' },
  { id: 'compression', label: 'Iron compression', x: 'dynamicLoft', y: 'smash' },
  { id: 'launch', label: 'Excessive launch', x: 'dynamicLoft', y: 'launchV' },
  { id: 'distance', label: 'Distance efficiency', x: 'ballSpeed', y: 'carry' },
  { id: 'energy', label: 'Energy transfer', x: 'clubSpeed', y: 'ballSpeed' },
  { id: 'low-point', label: 'Low-point control', x: 'lowPoint', y: 'aoa' },
  { id: 'swing-geometry', label: 'Swing geometry', x: 'swingH', y: 'clubPath' },
  { id: 'stopping', label: 'Stopping power', x: 'spin', y: 'descentV' },
];

export function presetOf(x: MeasurementKey, y: MeasurementKey): Preset | null {
  return PRESETS.find((p) => p.x === x && p.y === y) ?? null;
}

const LASTS: readonly SessionsChoice[] = [3, 6, 10, 20, 'all'];
const isKey = (v: string | null): v is MeasurementKey => v !== null && (MEASUREMENT_KEYS as readonly string[]).includes(v);

/** The view in a URL's search params; a missing or invalid param takes the default for that field. */
export function parseView(search: URLSearchParams): ExploreView {
  const club = search.get('club');
  const lastParam = search.get('last');
  const last = LASTS.find((l) => String(l) === lastParam) ?? DEFAULT_VIEW.last;
  const ids = (search.get('sessions') ?? '').split(',').filter((s) => s !== '');
  const shots = search.get('shots');
  const x = search.get('x');
  const y = search.get('y');
  const color = search.get('color');
  const show = search.get('show');
  const problem = search.get('problem');
  return {
    club: club !== null && club.trim() !== '' ? club : DEFAULT_VIEW.club,
    last,
    picked: ids.length > 0 ? ids : null,
    shots: shots === 'all' || shots === 'stock' ? shots : DEFAULT_VIEW.shots,
    x: isKey(x) ? x : DEFAULT_VIEW.x,
    y: isKey(y) ? y : DEFAULT_VIEW.y,
    color: color === 'none' || color === 'session' || isKey(color) ? color : DEFAULT_VIEW.color,
    show: show === 'matrix' ? 'matrix' : DEFAULT_VIEW.show,
    problem: (PROBLEM_IDS as readonly (string | null)[]).includes(problem) ? (problem as ProblemId) : DEFAULT_VIEW.problem,
  };
}

/**
 * The search string for a view, every field spelled out: '?club=Driver&last=6&shots=all&x=ftp&y=spinAxis&color=none'.
 * The matrix adds '&show=matrix', and a problem other than Direction '&problem=…'; the defaults are left out, so plot
 * links stay as they were.
 */
export function viewSearch(view: ExploreView): string {
  const q = new URLSearchParams();
  if (view.club !== null) q.set('club', view.club);
  q.set('last', String(view.last));
  if (view.picked && view.picked.length > 0) q.set('sessions', view.picked.join(','));
  q.set('shots', view.shots);
  q.set('x', view.x);
  q.set('y', view.y);
  q.set('color', view.color);
  if (view.show === 'matrix') q.set('show', 'matrix');
  if (view.problem !== DEFAULT_VIEW.problem) q.set('problem', view.problem);
  return `?${q.toString()}`;
}

/** The Explore link from a session's Overview: that session and club, every shot, the default axes. */
export function sessionExploreSearch(club: string, sessionId: string): string {
  return viewSearch({ ...DEFAULT_VIEW, club, picked: [sessionId] });
}

/** The view's sessions and shots as a Progression scope, for the shared scope bar and its helpers. */
export function toScope(view: ExploreView): Scope {
  return { ...DEFAULT_SCOPE, club: view.club, last: view.last, picked: view.picked, shots: view.shots };
}

export function withScope(view: ExploreView, scope: Scope): ExploreView {
  return { ...view, club: scope.club, last: scope.last, picked: scope.picked, shots: scope.shots };
}

/** Driver when the library has driver shots (the explorer was built for the slice), else the most-shot club. */
export function defaultClub(rows: readonly SessionRow[]): string | null {
  if (rows.some((r) => r.clubs.some((c) => c.club === 'Driver' && c.count > 0))) return 'Driver';
  return clubsInLibrary(rows)[0]?.club ?? null;
}

/** The club with the most shots; a tie goes to the club first in the bag. */
export function mostUsedClub(shots: readonly { club: string }[]): string | null {
  const counts = new Map<string, number>();
  for (const s of shots) counts.set(s.club, (counts.get(s.club) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || compareClubs(a[0], b[0]));
  return ranked[0]?.[0] ?? null;
}

/** A shot as the explorer uses it. `excluded` is the flag in effect (the store's, for the session loaded there). */
export interface ExploreShot { id: string; sessionId: string; label: string; m: Measurements; excluded: boolean }

export function toExploreShot(s: LibraryShot, excluded: boolean): ExploreShot {
  // The API types measurements loosely; every read goes through finiteValue.
  return { id: s.id, sessionId: s.sessionId, label: s.shotLabel ?? String(s.sourceRow), m: s.m as unknown as Measurements, excluded };
}

/**
 * The "What moves with" list's two sections: the likely causes (club delivery and strike) first, then ball
 * flight, whose results (curve, lateral) follow from spin axis and would otherwise crowd the top.
 */
export const LIST_SECTIONS: readonly { title: 'Club and strike' | 'Ball flight'; keys: readonly MeasurementKey[] }[] = [
  { title: 'Club and strike', keys: FIELD_DEFS.filter((f) => f.group === 'club' || f.group === 'impact').map((f) => f.key) },
  { title: 'Ball flight', keys: FIELD_DEFS.filter((f) => f.group === 'ball').map((f) => f.key) },
];

// In memory only, like Compare's remembered set: it lasts until the page reloads.
let remembered: string | null = null;

export function rememberView(search: string): void {
  remembered = search;
}

export function rememberedView(): string | null {
  return remembered;
}

export function forgetView(): void {
  remembered = null;
}

/** A click on a dot: adds it at the end of the pick (pick order is Compare's slot order), or takes it out. */
export function togglePicked(picked: readonly string[], id: string): string[] {
  return picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
}

/** A box dragged over the plot: replaces the pick, or (Shift) adds the shots not yet picked, in the box's order. */
export function brushPicked(picked: readonly string[], ids: readonly string[], additive: boolean): string[] {
  if (!additive) return [...ids];
  return [...picked, ...ids.filter((id) => !picked.includes(id))];
}
