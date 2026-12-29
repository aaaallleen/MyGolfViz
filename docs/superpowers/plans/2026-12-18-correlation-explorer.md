# Correlation Explorer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new local-only **Explore** tab that plots one measurement against another for one club across sessions, shows r, a trend line and a "What moves with Y" list, and lets the user pick shots (click or drag a box) to narrow the numbers, open them in Compare, exclude them, or open one in the Shot Inspector.

**Architecture:** Statistics (Pearson r, least-squares fit, the ranked list, the definition pairs) live in `@fsa/analytics/correlation.ts`. A hand-written SVG `ScatterPlot` plus colour scales live in `@fsa/visualizations`. The page lives in `apps/web/src/local/explore/`: URL-backed view state (`exploreView.ts`), plain-word copy (`words.ts`), two presentational panels, a dot menu, and `ExplorePage.tsx`, which reuses Progression's `ScopeBar` and scope helpers. Exclusion goes through the store when the shot's session is the one loaded there (so `useSessionSync` saves it once), else straight to `patchExclusions`. `SessionRoute` learns a `?shot=<id>` param so the Inspector can open on a given shot.

**Tech Stack:** React 19 + TypeScript, react-router, Base UI (`@base-ui/react/menu`), inline SVG, Vitest + Testing Library, Playwright (`npm run e2e:local`).

**Spec:** `docs/superpowers/specs/2026-12-18-correlation-explorer-design.md`

## Global Constraints

- Local build only. The nav gains `{ to: '/explore', label: 'Explore' }` after Gapping in `LOCAL_NAV`; nothing in `PUBLIC_NAV`.
- A value counts only when `typeof v === 'number' && Number.isFinite(v)`. Absent, `null`, `NaN`, strings: missing. Never drawn or counted as 0.
- r and the trend line need **n ≥ 3** and spread on both axes; "few shots" when **n < `FEW_SHOTS` (5)**.
- Strength: |r| ≥ 0.7 `strong`, ≥ 0.4 `moderate`, ≥ 0.2 `weak`, else `none`.
- Definition groups: `{ftp, ftt, clubPath}` and `{smash, ballSpeed, clubSpeed}`.
- List sections, in this order: **Club and strike** (`fields.ts` groups `club` + `impact`), **Ball flight** (group `ball`). Environment (altitude) is never listed. The Y metric is never listed.
- Default view: club `Driver` (else the library's most-shot club), Sessions Last 6, **All shots**, preset Slice diagnosis (`ftp` × `spinAxis`), Colour None.
- Exclusion uses only the app-wide exclusion (`patchExclusions` / the store). No second list.
- Picking is never saved. Compare slots follow pick order: first picked is A.
- Charts: hand-written SVG, theme tokens from `packages/visualizations/src/theme.ts`, `data-*` hooks for tests. Before choosing colours in Task 2, load the `dataviz` skill.
- Copy: plain words, sentence case. Unicode minus (U+2212) in a formatted r.
- Tests with every task (unit), and an `e2e-local` spec (Task 8).
- **No commits during execution.** The owner asks for commits and the PR; don't commit `.agents/`, `.claude/`, `Desktop_design.md`, `skills-lock.json`.

## Review Focus

1. **Loosely typed measurements** (a key absent from `m`, `null`, a string): the shot is not drawn, not counted in n, and never plotted at 0. Tests in Task 1 (`finiteValue`, `pairsOf`) and Task 5 ("a shot missing Y is not drawn").
2. **Degenerate data:** 0, 1 or 2 drawn shots, or every shot with the same X: no r, no trend line, no `NaN` in any SVG attribute. Tests in Task 1 (`correlate`) and Task 2 ("renders 0 and 1 points without NaN").
3. **Picked shots that stop being drawn** after a Y change, a Stock switch or an exclusion: they leave the pick, and Open in Compare only ever sends drawn picks. Test in Task 6.
4. **Excluding a shot from the session loaded in the store:** the store changes, exactly one PATCH goes out (through `useSessionSync`), and a rolled-back save shows the shot included again. Test in Task 7.
5. **Names and ids in the URL** (`E2E Explore Driver`, `7 Iron`, `A&B`): `viewSearch` → `parseView` round-trips them. Test in Task 3.

---

### Task 1: Correlation statistics in `@fsa/analytics`

**Files:**
- Create: `packages/analytics/src/correlation.ts`
- Modify: `packages/analytics/src/progression.ts` (export the stock filter), `packages/analytics/src/index.ts`
- Test: `packages/analytics/src/correlation.test.ts`, `packages/analytics/src/progression.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // progression.ts: the private pick() becomes this export; every internal caller switches to it.
  export function pickShots<T extends { excluded: boolean }>(shots: readonly T[], choice: ShotsChoice): T[];

  // correlation.ts
  export const MIN_PAIRS = 3;
  export function finiteValue(m: object, key: MeasurementKey): number | null;
  export interface Pair { id: string; x: number; y: number }
  export function pairsOf(shots: readonly { id: string; m: object }[], x: MeasurementKey, y: MeasurementKey): Pair[];
  export interface Correlation { n: number; r: number | null; slope: number | null; intercept: number | null; few: boolean }
  export function correlate(pairs: readonly { x: number; y: number }[]): Correlation;
  export type Strength = 'strong' | 'moderate' | 'weak' | 'none';
  export function strength(r: number): Strength;
  export interface MovesWithRow { key: MeasurementKey; n: number; r: number; few: boolean }
  export function movesWith(shots: readonly { id: string; m: object }[], y: MeasurementKey, candidates: readonly MeasurementKey[]): MovesWithRow[];
  export const DEFINITION_GROUPS: readonly (readonly MeasurementKey[])[];
  export function relatedByDefinition(a: MeasurementKey, b: MeasurementKey): boolean;
  ```

- [ ] **Step 1: Write the failing tests** in `correlation.test.ts`:
  - `finiteValue`: `{}`→null, `{carry: null}`→null, `NaN`→null, `Infinity`→null, `'3'`→null, `0`→0, `-2.5`→-2.5.
  - `pairsOf` keeps only shots with both values, in input order: shots `a {ftp:1, spinAxis:2}`, `b {ftp:1}`, `c {spinAxis:3}`, `d {ftp:0, spinAxis:0}` → `[{id:'a',x:1,y:2},{id:'d',x:0,y:0}]`.
  - `correlate` exact line `(1,3),(2,5),(3,7)` → `{n:3, r:1, slope:2, intercept:1, few:true}` (toBeCloseTo).
  - `correlate` `(1,5),(2,3),(3,1)` → r −1, slope −2.
  - `correlate` x `[1,2,3,4,5]`, y `[2,4,5,4,5]` → r ≈ 0.7746 (4 dp), slope 0.6, intercept 2.2, few false.
  - `correlate` two pairs → n 2, r/slope/intercept null. Empty → n 0, all null, few true.
  - `correlate` with every x equal (3 pairs) → r null, slope null; every y equal → r null.
  - `strength`: 0.7 strong, 0.69 moderate, −0.4 moderate, 0.2 weak, 0.19 none, −0.95 strong.
  - `movesWith`: 6 shots where `ftp` tracks `spinAxis` exactly, `clubSpeed` loosely, `altitude` constant, `ftt` on only 2 shots; candidates `['clubSpeed','ftp','spinAxis','altitude','ftt']`, y `spinAxis` → keys `['ftp','clubSpeed']` (Y left out, constant left out, n < 3 left out, strongest |r| first), each with its n.
  - `movesWith` ties keep candidate order.
  - `relatedByDefinition('ftp','clubPath')` true, `('ftt','ftp')` true, `('ballSpeed','clubSpeed')` true, `('ftp','ftp')` false, `('smash','carry')` false, `('ftp','smash')` false.
  - In `progression.test.ts`: `pickShots` with `'stock'` drops excluded shots, `'all'` returns a new array with every shot.

- [ ] **Step 2: Run** `npx vitest run packages/analytics/src/correlation.test.ts packages/analytics/src/progression.test.ts`. Expected: FAIL (module/export not found).

- [ ] **Step 3: Implement.** `correlate` uses mean-centred sums (Sxy/√(Sxx·Syy), slope Sxy/Sxx); spread is zero when Sxx or Syy is 0. `few` is `n < FEW_SHOTS`. Export `* from './correlation'` in `index.ts`. Rename `pick` → exported `pickShots` and update its callers in `progression.ts`.

- [ ] **Step 4: Run** the Step 2 command, then `npx vitest run packages/analytics`. Expected: PASS.

---

### Task 2: `ScatterPlot` and colour scales in `@fsa/visualizations`

Load the `dataviz` skill before choosing the colour stops.

**Files:**
- Create: `packages/visualizations/src/ScatterPlot.tsx`, `packages/visualizations/src/scatterColors.ts`
- Modify: `packages/visualizations/src/index.ts`
- Test: `packages/visualizations/src/ScatterPlot.test.tsx`, `packages/visualizations/src/scatterColors.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // scatterColors.ts
  export const SEQUENTIAL_STOPS: readonly string[]; // low → high, monotone lightness on SURFACE
  export const DIVERGING_STOPS: readonly string[];  // odd length; the middle stop is a neutral grey
  export interface MetricScale { kind: 'sequential' | 'diverging'; lo: number; hi: number; stops: readonly string[]; color(v: number): string }
  export function metricScale(values: readonly number[], signed: boolean): MetricScale | null;
  export function sessionColor(index: number): string; // CLUB_SERIES[index % CLUB_SERIES.length]

  // ScatterPlot.tsx
  export const SCATTER_WIDTH = 640;
  export interface ScatterPoint {
    id: string; x: number; y: number;
    color: string | null;        // null: drawn hollow (no colour value)
    label: string;               // the dot's accessible name
    tooltip: readonly string[];  // lines shown on hover or focus
    excluded?: boolean;          // dashed outline
  }
  export interface ScatterPlotProps {
    points: readonly ScatterPoint[];
    xTitle: string; yTitle: string;
    tick: { x(v: number): string; y(v: number): string };
    picked: readonly string[];
    trend: { slope: number; intercept: number; from: number; to: number } | null;
    ariaLabel: string;
    onToggle(id: string): void;
    onBrush(ids: string[], additive: boolean): void;  // ids left to right
    onMenu(id: string, anchor: Element | { x: number; y: number }): void; // element (keyboard) or client point (pointer)
    width?: number;
  }
  export function idsInBox(points: readonly { id: string; x: number; y: number }[], box: { x0: number; x1: number; y0: number; y1: number }): string[];
  export function ScatterPlot(props: ScatterPlotProps): JSX.Element;
  ```
- Rendering contract (tests rely on it): `<svg role="group" aria-label={ariaLabel}>`; each dot `<circle data-shot-id role="button" aria-label aria-pressed tabIndex>` with `data-picked`, `data-hollow="true"` when `color` is null (fill `none`, coloured stroke), `data-excluded="true"` when excluded; trend `<line data-role="trend">` from `from` to `to`, clipped to the plot; tooltip `<g data-role="tooltip">`; drag box `<rect data-role="brush">`. When any dot is picked, unpicked dots fade (fill-opacity 0.25) and picked ones get an INK ring. Dashed zero lines when 0 is inside an axis range. Domains: data extent padded 6%, a single value → ±1, no points → [−1, 1]; ticks from `niceTicks`.
- Interaction: roving tabindex over dots ordered by x (Tab enters at the first). ←/→ (and ↓/↑) move focus; Home/End; Enter/Space → `onToggle`; Shift+F10 or the ContextMenu key → `onMenu(id, element)`. Click → `onToggle` (not after a drag or a long-press). `contextmenu` on a dot → `preventDefault` + `onMenu(id, {x: clientX, y: clientY})`. Touch long-press (500 ms, < 8 px movement) → `onMenu`. Drag on the plot background more than 4 px → brush box; on release `onBrush(idsInBox(...), shiftKey)`. Screen → data coordinates through `svg.getScreenCTM()?.inverse()`; no CTM (jsdom) means no brushing.

- [ ] **Step 1: Write the failing tests.**
  - `scatterColors.test.ts`: sequential `color(lo)` = first stop, `color(hi)` = last stop; diverging over `[-0.4, 0.8]` has lo −0.8, hi 0.8, `color(0)` = middle stop, `color(0.8)` = last; every value equal → every colour the middle stop; `metricScale([], …)` → null; `sessionColor(8) === sessionColor(0)`.
  - `ScatterPlot.test.tsx`:
    - one button per point with its label, `aria-pressed="false"`; the group is named by `ariaLabel`.
    - a `color: null` point has `data-hollow="true"` and `fill="none"`.
    - picked: `aria-pressed="true"` and `data-picked="true"`; with one picked, an unpicked dot has fill-opacity 0.25; with none picked, no dot is faded.
    - `trend` given → one `[data-role="trend"]`; `null` → none.
    - click a dot → `onToggle('b')`.
    - keyboard: Tab focuses the leftmost dot, ArrowRight focuses the next by x, Enter → `onToggle`, Shift+F10 → `onMenu(id, <that circle element>)`.
    - `contextmenu` on a dot → `onMenu(id, {x, y})` and the event is default-prevented.
    - long-press (fake timers, `pointerType: 'touch'`, 500 ms) → `onMenu`, and the following click doesn't toggle.
    - focus a dot → its tooltip lines show; blur → gone.
    - renders 0 points and 1 point with no `NaN` in any attribute (`container.innerHTML` doesn't contain `NaN`).
    - `idsInBox`: returns ids inside, ordered by x (left to right); a box given with `x0 > x1` / `y0 > y1` works the same.

- [ ] **Step 2: Run** `npx vitest run packages/visualizations/src/ScatterPlot.test.tsx packages/visualizations/src/scatterColors.test.ts`. Expected: FAIL (modules not found).

- [ ] **Step 3: Implement** both modules and export `ScatterPlot`, `idsInBox`, `SCATTER_WIDTH`, `metricScale`, `sessionColor`, `SEQUENTIAL_STOPS`, `DIVERGING_STOPS` and the types from `index.ts`. Colours interpolate in RGB between stops.

- [ ] **Step 4: Run** the Step 2 command, then `npx vitest run packages/visualizations`. Expected: PASS.

---

### Task 3: View state and plain words

**Files:**
- Create: `apps/web/src/local/explore/exploreView.ts`, `apps/web/src/local/explore/words.ts`
- Test: `apps/web/src/local/explore/exploreView.test.ts`, `apps/web/src/local/explore/words.test.ts`

**Interfaces:**
- Consumes: `Scope`, `DEFAULT_SCOPE`, `SessionsChoice`, `clubsInLibrary` from `../progression/scope`; `Strength`, `relatedByDefinition` from Task 1.
- Produces:
  ```ts
  // exploreView.ts
  export type ColorBy = 'none' | 'session' | MeasurementKey;
  export interface ExploreView { club: string | null; last: SessionsChoice; picked: string[] | null; shots: ShotsChoice; x: MeasurementKey; y: MeasurementKey; color: ColorBy }
  export const DEFAULT_VIEW: ExploreView; // { club: null, last: 6, picked: null, shots: 'all', x: 'ftp', y: 'spinAxis', color: 'none' }
  export interface Preset { id: string; label: string; x: MeasurementKey; y: MeasurementKey }
  export const PRESETS: readonly Preset[]; // the spec's 11, in the spec's order and labels
  export function presetOf(x: MeasurementKey, y: MeasurementKey): Preset | null;
  export function parseView(search: URLSearchParams): ExploreView;
  export function viewSearch(view: ExploreView): string;   // '?club=…&last=6&sessions=a,b&shots=all&x=ftp&y=spinAxis&color=none'
  export function sessionExploreSearch(club: string, sessionId: string): string; // viewSearch({ ...DEFAULT_VIEW, club, picked: [sessionId] })
  export function toScope(view: ExploreView): Scope;        // { ...DEFAULT_SCOPE, club, last, picked, shots }
  export function withScope(view: ExploreView, scope: Scope): ExploreView;
  export function defaultClub(rows: readonly SessionRow[]): string | null; // 'Driver' if any session has Driver shots, else clubsInLibrary(rows)[0]
  export function mostUsedClub(shots: readonly { club: string }[]): string | null; // ties: compareClubs order
  export interface ExploreShot { id: string; sessionId: string; label: string; m: Measurements; excluded: boolean }
  export function toExploreShot(s: LibraryShot, excluded: boolean): ExploreShot; // label: shotLabel ?? String(sourceRow)
  export const LIST_SECTIONS: readonly { title: 'Club and strike' | 'Ball flight'; keys: readonly MeasurementKey[] }[];
  export function rememberView(search: string): void;  // in memory, like Compare's rememberSet
  export function rememberedView(): string | null;
  export function forgetView(): void;                   // tests

  // words.ts
  export function metricName(key: MeasurementKey): string;  // in-sentence: 'face to path', 'launch H', 'H-plane'
  export function formatR(r: number): string;               // '+0.91', '−0.42', '0.00'
  export function tickText(key: MeasurementKey, v: number): string; // '2° R', '0°', '1.5 in toe'
  export function trendStep(xs: readonly number[]): number; // 10^floor(log10(sd)); 1 when sd is 0 or n < 2
  export function amountText(v: number): string;            // |v| ≥ 100 → whole number with separators; else 2 significant digits
  export function trendSentence(x: MeasurementKey, y: MeasurementKey, slope: number, step: number): string;
  export function definitionNote(a: MeasurementKey, b: MeasurementKey): string | null;
  export function countLine(drawn: number, total: number): string; // '60 of 63 shots have both'; '1 of 1 shot has both'
  export function basisLine(picked: number, drawn: number): string; // 'All 60 shots' when picked is 0, else 'Picked 6 of 60'
  ```
- `parseView`: invalid or unknown values fall back to `DEFAULT_VIEW` per field; `sessions` is a comma list (empty → null); `x`, `y` and a metric `color` must be in `MEASUREMENT_KEYS`.
- `trendSentence` direction phrases (X uses the positive side; Y uses the slope's sign): LR `further right`/`further left`, updown `further up`/`further down`, toeheel `further toward the toe`/`further toward the heel`, highlow `higher`/`lower`, aheadbehind `further ahead`/`further behind`. With a direction: `{amount}{unit} of {name} {phrase}`; without: `{amount}{unit} more|less {name}`. Units from `unitSuffix`. When the Y amount rounds to 0: `… goes with almost no change in {name}`.
- `definitionNote`: `{ftp,ftt,clubPath}` → `Related by definition: the launch monitor computes face to path as face to target − club path.`; `{smash,ballSpeed,clubSpeed}` → `Related by definition: the launch monitor computes smash factor as ball speed ÷ club speed.`; else null.

- [ ] **Step 1: Write the failing tests.**
  - `exploreView.test.ts`: empty params → `DEFAULT_VIEW`; a full set parses; `last=7`, `shots=some`, `x=nope`, `color=nope` → defaults for those fields only; `viewSearch` → `parseView` round-trips a view with club `A&B 7 Iron`, sessions `['s1','s2']`, shots `stock`, x `impactLateral`, y `spin`, colour `session`; `PRESETS` has 11 entries whose `[x, y]` pairs equal the spec table in order; `presetOf('ftp','spinAxis')?.label === 'Slice diagnosis'`, `presetOf('ftp','carry') === null`; `defaultClub` picks Driver when present even if a 7 Iron has more shots, else the most-shot club, null for no rows; `mostUsedClub` and its tie; `sessionExploreSearch('Driver','s1')` parses to club Driver, picked `['s1']`, shots `all`; `LIST_SECTIONS` titles in order, no `altitude`, `ftp` in the first, `spinAxis` in the second; remember/forget.
  - `words.test.ts`: `metricName('ftp') === 'face to path'`, `('launchH') === 'launch H'`, `('swingH') === 'H-plane'`; `formatR(0.912) === '+0.91'`, `formatR(-0.415) === '−0.42'` (U+2212), `formatR(0.001) === '0.00'`; `tickText('ftp', 2) === '2° R'`, `tickText('ftp', -1.5) === '1.5° L'`, `tickText('carry', 250) === '250 yd'`; `trendStep([1,2,3,4,5])` = 1, spin-like values `[2000,2600,3100,2400]` → 100, `[5,5,5]` → 1; `amountText(2.87) === '2.9'`, `(0.0342) === '0.034'`, `(287.4) === '287'`, `(1234.5) === '1,235'`; `trendSentence('ftp','spinAxis', 2.87, 1) === 'Each 1° of face to path further right goes with 2.9° of spin axis further right'`; `trendSentence('clubSpeed','ballSpeed', 1.42, 1) === 'Each 1 mph more club speed goes with 1.4 mph more ball speed'`; `trendSentence('spin','descentV', -0.0042, 100) === 'Each 100 rpm more spin goes with 0.42° less descent angle'`; `trendSentence('ftp','carry', 0.0001, 1)` ends `goes with almost no change in carry`; `definitionNote` both groups and null; `countLine(60,63)`, `countLine(1,1)`, `basisLine(0,60) === 'All 60 shots'`, `basisLine(6,60) === 'Picked 6 of 60'`, `basisLine(0,1) === 'All 1 shot'`.

- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore`. Expected: FAIL (modules not found).

- [ ] **Step 3: Implement** both modules.

- [ ] **Step 4: Run** the Step 2 command. Expected: PASS.

---

### Task 4: The numbers panel and the "What moves with" list

**Files:**
- Create: `apps/web/src/local/explore/ExploreNumbers.tsx`, `apps/web/src/local/explore/MovesWithList.tsx`
- Test: `apps/web/src/local/explore/ExploreNumbers.test.tsx`, `apps/web/src/local/explore/MovesWithList.test.tsx`

**Interfaces:**
- Consumes: Task 1 `Correlation`, `MovesWithRow`, `strength`, `relatedByDefinition`; Task 3 `formatR`, `trendSentence`, `definitionNote`, `metricName`.
- Produces:
  ```ts
  export interface ExploreNumbersProps {
    x: MeasurementKey; y: MeasurementKey;
    basis: string;                 // basisLine(...)
    corr: Correlation;
    step: number;                  // trendStep of the basis X values
    excludedIncluded: number;      // excluded shots among the basis while Shots is All
  }
  export function ExploreNumbers(props: ExploreNumbersProps): JSX.Element;
  export interface MovesWithListProps {
    y: MeasurementKey; basis: string; n: number;
    sections: readonly { title: string; rows: readonly MovesWithRow[] }[];
  }
  export function MovesWithList(props: MovesWithListProps): JSX.Element;
  ```
- ExploreNumbers copy, in order: the basis line; `r = +0.91 · strong` and the trend sentence (only when `corr.r !== null`); else `Too few shots for r or a trend line (3 needed)` when n < 3, or `No r: one of the two has the same value on every shot`; `Few shots: read with care` when `corr.few && n > 0`; `{k} excluded shots are included here · choose Stock shots only to leave them out` when `excludedIncluded > 0` (singular `1 excluded shot is`); always `Correlation is not causation: two measurements moving together doesn't show that one causes the other.`; `definitionNote(x, y)` when not null.
- MovesWithList: `h2` `What moves with {fieldDef(y).label}`; the basis line; `Few shots: read with care` when `n < 5`; one `h3` per section; an `ol` of rows: label, formatted r, `n 58`, a `by definition` tag when `relatedByDefinition(row.key, y)`, a bar whose width is |r| (sign as a modifier class). A section with no rows: `None with 3 or more shots here`.

- [ ] **Step 1: Write the failing tests** for each copy line above (shown and not shown), the r line format, the definition note for `ftp`×`clubPath` and none for `ftp`×`spinAxis`; for the list: heading text, section order, row order as given, `n 58`, the `by definition` tag on `ftt` when Y is `ftp` and not on `clubSpeed`, the empty-section text, the few-shots line at n 4 and not at 5.

- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore/ExploreNumbers.test.tsx apps/web/src/local/explore/MovesWithList.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement** both components (styles in `apps/web/src/local/explore/explore.css`, imported by `ExplorePage` in Task 5).

- [ ] **Step 4: Run** the Step 2 command. Expected: PASS.

---

### Task 5: `ExplorePage`: route, nav, scope, axes, colour, plot and numbers

**Files:**
- Create: `apps/web/src/local/explore/ExplorePage.tsx`, `apps/web/src/local/explore/explore.css`, `apps/web/src/local/progression/scopeBar.css`
- Modify: `apps/web/src/local/progression/ScopeBar.tsx` (optional Band), `apps/web/src/local/progression/progression.css` (scope rules move out), `apps/web/src/local/LocalRoutes.tsx`, `apps/web/src/mode.ts`
- Test: `apps/web/src/local/explore/ExplorePage.test.tsx`, `apps/web/src/layout/Nav.test.tsx`, `apps/web/src/local/progression/ProgressionPage.test.tsx` (Band still shown)

**Interfaces:**
- Consumes: Tasks 1–4; `ScopeBar`, `resolveClub`, `sessionsForClub`, `shotsQueryIds`, `scopeLine` from `../progression`.
- Produces: `export default function ExplorePage()` (lazy route `/explore`); `ScopeBarProps.showBand?: boolean` (default `true`).
- Page structure: `h1` Explore → `ScopeBar` (`showBand={false}`) → a controls row of `SelectField`s labelled **Preset** (the 11 labels, plus `Custom` only while no preset matches), **X**, **Y** (every `MEASUREMENT_KEYS` by `fieldDef(k).label`), **Colour** (`None`, `Session`, then every metric) → colour legend (Session: swatch + `name · date` per shown session; metric: gradient of the scale's stops with `tickText` labels at lo, (0 for diverging,) hi) → the count line (`countLine`) → plot and, beside it (stacked under 900 px), `ExploreNumbers` then `MovesWithList`.
- Data: like `ProgressionPage` (sessions, then shots per `[club, shown ids]` key, stale answer dimmed, retry states, "No sessions yet" empty state). Shots → `toExploreShot` → `pickShots(view.shots)` → `pairsOf(x, y)` are the drawn shots. Basis = drawn shots (Task 6 adds picking). `correlate` over the basis pairs; trend from min to max basis X; list: `movesWith(basis shots, y, section.keys)` per `LIST_SECTIONS`. Colour: None → theme `CLUB`; Session → `sessionColor(index in shown)`; metric → `metricScale(values, fieldDef(key).direction !== null)`, a shot without the value → `color: null`.
- Dot label: `Shot 12, {session name}, {formatSessionDate(date, {setByYou:false})}: {X label} {formatMeasurement}, {Y label} {formatMeasurement}` + `, excluded`. Tooltip: `{name} · {date}`, `Shot 12` (+ ` · excluded`), the X line, the Y line, and the colour metric line (`formatMeasurement`, which shows the not-measured mark) when colouring by a metric.
- No drawn shots: `EmptyState` titled `No shots have both {X label} and {Y label}` with body `Try other measurements or more sessions.`, instead of the plot and panels.
- View changes push `viewSearch(next)`; ScopeBar changes go through `withScope`.
- Move every `.prog-scope*` and `.prog-choose*` rule (including any inside media queries) from `progression.css` to `scopeBar.css`, imported by `ScopeBar.tsx`.
- `LOCAL_NAV` gets Explore after Gapping; route `/explore` lazy like Gapping.

- [ ] **Step 1: Write the failing tests** (`ExplorePage.test.tsx`, api mocked like `ProgressionPage.test.tsx`; render in `MemoryRouter` + `WorkingSetProvider`; fixtures: two sessions with Driver and 7 Iron shots whose ftp/spinAxis rise together):
  - default: club select shows Driver (although 7 Iron has more shots), Preset `Slice diagnosis`, X `Face to path`, Y `Spin axis`, count line `5 of 6 shots have both` (one shot lacks spinAxis), `r = +… · strong`, 5 dot buttons.
  - no Driver in the library → the most-shot club.
  - choosing Y `Carry` pushes `y=carry` to the URL and the Preset shows `Custom`; choosing preset `Energy transfer` sets X `Club speed`, Y `Ball speed`.
  - Shots `Stock shots only` drops the excluded shot from the count line.
  - "What moves with Spin axis": sections `Club and strike` then `Ball flight`; no `Spin axis` row; no `Altitude` row.
  - X `Club path` × Y `Face to path` shows the definition note.
  - only 2 drawn shots: no r line, no `[data-role="trend"]`, the few-shots line.
  - Colour `Session` shows a legend entry per shown session; Colour `Lateral impact` with one shot lacking it → one `data-hollow="true"` dot.
  - a URL with `sessions=s1` shows only s1's shots.
  - `Nav.test.tsx`: the local order is `Sessions, Progression, Compare, Gapping, Explore, Load Session CSV, Help`; Explore links to `/explore`; the public nav has no Explore.
  - `ScopeBar` with `showBand={false}` has no Band control (in `ExplorePage.test.tsx`); Progression still shows Band (existing test keeps passing).

- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore/ExplorePage.test.tsx apps/web/src/layout/Nav.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement** the page, CSS, route, nav and the ScopeBar change.

- [ ] **Step 4: Run** `npx vitest run apps/web/src/local apps/web/src/layout`. Expected: PASS.

---

### Task 6: Picking, Open in Compare, and the remembered view

**Files:**
- Modify: `apps/web/src/local/explore/ExplorePage.tsx`, `apps/web/src/local/explore/explore.css`
- Test: `apps/web/src/local/explore/ExplorePage.test.tsx`

**Interfaces:**
- Consumes: `setSearch` from `../compare/compareState`; Task 3 `rememberView`, `rememberedView`, `basisLine`.
- Picking state: `picked: string[]` in pick order. Click toggles (append / remove). Brush: `additive` appends ids not yet picked, in the given order; otherwise replaces. **Clear** button (disabled when nothing is picked). When the drawn ids change, an effect drops picks that are no longer drawn (only once the current key's shots have loaded).
- With picks, the basis is the picked shots: `ExploreNumbers` and `MovesWithList` get `basisLine(picked, drawn)` and stats over the picked shots; the trend line spans the picked X range.
- **Open in Compare** shown for 1–4 picks: navigates to `/compare` + `setSearch({ a: p[0], b: p[1] ?? null, extra: p.slice(2) })`. With 5+ picks: no button, the hint `Pick up to 4 shots to open them in Compare`.
- Hint above the plot: `Click dots to pick them, or drag a box. Shift-drag adds to the pick.`
- Remembered view: whenever the URL holds a view, `rememberView(viewSearch(view))`. A PUSH to bare `/explore` replaces it with `rememberedView()` when there is one (copy Compare's `location.key` effect).

- [ ] **Step 1: Write the failing tests:**
  - click two dots → `Picked 2 of 5` in both panels; Clear → `All 5 shots`.
  - Open in Compare after picking b then a → a probe route at `/compare` sees `?a=b&b=a` (pick order).
  - 5 picks → no Open in Compare button, the hint shows.
  - picks survive a Colour change; after Y changes to a metric one picked shot lacks, that shot leaves the pick (`Picked 1 of …`), and Open in Compare sends only the other.
  - Stock switch drops a picked excluded shot from the pick.
  - bare `/explore` reached by a PUSH after a visit with `y=carry` lands on that view; reached by POP (initial entry) it doesn't redirect (`forgetView()` in `beforeEach`).

- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore/ExplorePage.test.tsx`. Expected: FAIL on the new tests.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** the Step 2 command. Expected: PASS.

---

### Task 7: The dot menu: Exclude/Include and Open in Shot Inspector

**Files:**
- Create: `apps/web/src/local/explore/ShotMenu.tsx`
- Modify: `apps/web/src/local/explore/ExplorePage.tsx`, `apps/web/src/local/SessionRoute.tsx`
- Test: `apps/web/src/local/explore/ExplorePage.test.tsx`, `apps/web/src/local/SessionRoute.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface ShotMenuProps {
    shot: { id: string; label: string; excluded: boolean } | null; // null: closed
    anchor: Element | { x: number; y: number } | null;
    onClose(): void;
    onSetExcluded(excluded: boolean): void;
    onInspect(): void;
  }
  export function ShotMenu(props: ShotMenuProps): JSX.Element;
  ```
  Controlled `@base-ui/react/menu` (`Menu.Root open`, `Menu.Positioner anchor` — a point becomes a virtual element with a zero-size `getBoundingClientRect`), reusing the `lib-menu` classes. Group label `Shot 12`; items `Exclude shot` / `Include shot`, `Open in Shot Inspector`.
- Effective excluded flag per shot: `ws.sessionId === shot.sessionId && ws.workingSet ? ws.excludedIds.has(shot.id) : (override[shot.id] ?? shot.excluded)`.
- Setting it: same session as the store → `ws.setExcluded(id, value)` only (`useSessionSync` saves and rolls back on failure). Otherwise → `override[id] = value`, then `api.patchExclusions(sessionId, value ? { exclude: [id], include: [] } : { exclude: [], include: [id] })`; on failure drop the override and `toast.error("Couldn't save exclusions")`.
- Open in Shot Inspector → `/sessions/{enc(sessionId)}/inspect?shot={enc(id)}`.
- `SessionRoute`: once the session is loaded (`sessionId === id && openId === id`) and the URL has `shot`, call `ws.reveal(shot)` and replace the URL without `shot` (keep other params).

- [ ] **Step 1: Write the failing tests:**
  - right-click a dot → menu with `Exclude shot` and `Open in Shot Inspector`; Exclude → `patchExclusions('s2', { exclude: ['x'], include: [] })`, the dot gets `data-excluded="true"`, and with Stock on it leaves the plot.
  - a failed PATCH → `toast.error("Couldn't save exclusions")` and the shot shows included again.
  - excluded shot → menu offers `Include shot` → `include: ['x']`.
  - a shot of the session loaded in the store (preload with `loadSession`) → no direct `patchExclusions` call from the explorer; `ws.excludedIds` holds the id (probe component), and `useSessionSync` mounted in the test sends exactly one PATCH.
  - keyboard: focus a dot, Shift+F10 → the menu; choose `Open in Shot Inspector` → probe at `/sessions/:id/inspect` sees `?shot=x`.
  - `ExploreNumbers` shows `1 excluded shot is included here…` after excluding with Shots All.
  - `SessionRoute.test.tsx`: `/sessions/s1/inspect?shot=x2` (two shots) → the Inspector shows shot x2 selected and the URL search becomes empty; with the session already loaded (Preload) the same works.

- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore/ExplorePage.test.tsx apps/web/src/local/SessionRoute.test.tsx`. Expected: FAIL on the new tests.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run** `npx vitest run apps/web`. Expected: PASS.

---

### Task 8: Explore link on the session Overview, and the e2e spec

**Files:**
- Modify: `apps/web/src/paths.ts`, `apps/web/src/pages/OverviewPage.tsx`
- Create: `e2e-local/explore.spec.ts`
- Test: `apps/web/src/pages/OverviewPage.test.tsx`, `e2e-local/explore.spec.ts`

**Interfaces:**
- `AppPaths.explore: ((club: string) => string) | null` — local with a session: `club => '/explore' + sessionExploreSearch(club, sessionId)`; local without: `() => '/explore'`; public: `null`.
- Overview head: an `Explore` link (`fsa-btn fsa-btn--secondary fsa-touch`) beside Edit details, for club `filters.club ?? pickedClub ?? mostUsedClub(workingSet.shots)`; hidden when `paths.explore` is null or there is no club.

- [ ] **Step 1: Write the failing unit tests** in `OverviewPage.test.tsx` (`vi.stubEnv`): local → `Explore` links to `/explore?club=Driver&…&sessions=<id>…` (parse with `parseView` and assert club + picked); with the club filter on 7 Iron → club `7 Iron`; public → no Explore link.

- [ ] **Step 2: Run** `npx vitest run apps/web/src/pages/OverviewPage.test.tsx`. Expected: FAIL. Implement; run again. Expected: PASS.

- [ ] **Step 3: Write `e2e-local/explore.spec.ts`** (serial, CSP tracked like `compare.spec.ts`; own club `E2E Explore Driver`, sessions `Explore Later` 2031-04-02 from `FIXTURES[2]` and `Explore Earlier` 2031-04-01 from `FIXTURES[0]`, both `withClub`). Expected counts from the CSVs: 91 + 16 = 107 shots, 89 + 14 = 103 with both face to path and spin axis; if the parser's counts differ, use the parser's and ledger it.
  1. Explore tab → choose the club → Preset `Slice diagnosis`, `103 of 107 shots have both`, an r line matching `/^r = \+0\.\d\d · (strong|moderate)$/`, 103 dots, both list sections.
  2. Click two dots → `Picked 2 of 103`; Open in Compare → `#/compare?a=<first>&b=<second>` (ids from `data-shot-id`), both slot labels visible.
  3. Drag a box over the plot → `/^Picked \d+ of 103$/`; Shift-drag elsewhere grows it; Clear → `All 103 shots`.
  4. Shots `Stock shots only`, right-click a dot → Exclude shot → `102 of 106 shots have both`; reload keeps it; Shots All → the dot has `data-excluded="true"` → right-click → Include shot → back to `103 of 107` after switching to Stock.
  5. Focus a dot with the keyboard, Shift+F10 → Open in Shot Inspector → URL `#/sessions/<id>/inspect` with no `shot` param, heading `Shot <n> · …` where `<n>` comes from the dot's label.
  6. Open `Explore Later` from Sessions → Overview → `Explore` → `89 of 91 shots have both`, and the Sessions select shows `Choose…`.
  7. Change Y to Carry → Sessions tab → Explore tab → same URL, Y still Carry.

- [ ] **Step 4: Run** `npm run e2e:local -- explore.spec.ts`. Expected: 7 passed. Then the full gates: `npm test`, `npm run typecheck`, `npm run e2e:local`. Expected: all pass.
