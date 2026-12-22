# Problem Matrices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Explore's correlation triangle with five problem matrices (inputs across, outcomes down) showing r, Spearman ρ and the shot count per cell; a cell opens the scatter.

**Architecture:** `@fsa/analytics` gains `spearman`, `correlationMatrix` and the dependent-pair list (replacing the two definition groups). The web app gets a `problems.ts` table of the five matrices, an HTML-table `ProblemMatrix` component with roving keyboard focus and a hover/focus tooltip, and an `ExploreMatrix` panel that turns shots into cell views. The SVG `CorrelationGrid`, `correlationGrid`, `measuredKeys` and the `GRID_*` constants are deleted.

**Tech Stack:** React 19 + TS, Vitest (node + jsdom), Playwright `e2e-local`.

**Spec:** `docs/superpowers/specs/2026-12-22-problem-matrices-design.md` (replaces `2026-12-20-correlation-grid-design.md`; extends `2026-12-18-correlation-explorer-design.md`).

## Global Constraints

- Local/Mac build only: `npm run build:public && npm run verify:public` stays clean.
- A missing value is never 0 (`finiteValue`); pairs are dropped pair by pair (`pairsOf`).
- r and ρ need at least `MIN_PAIRS` (3) shots with both values; "few" is under `FEW_SHOTS` (5).
- Cell colour is `rColor(r)` (existing); printed text keeps ≥ 4.5:1 (already true for `rColor`).
- URL: `show=matrix` only for the matrix; `problem=<id>` only when it isn't `direction`. Plot URLs without a problem are unchanged.
- No commits during execution (the user commits when they choose).

## Review Focus

1. A measurement missing on every shot in scope (no impact data, no launch H): its column or row stays, its cells read "0 shots", none shows an r. — test in Task 4.
2. Picked shots that leave the scope (Stock only, exclusion) while the matrix shows: dropped, and they don't come back with the scope. — test in Task 4.
3. Arrow keys at a matrix's edges and around Trajectory's spin × spin cell: focus always lands on a cell button, never on the self cell or out of the table. — test in Task 3.
4. Switching Problem after moving focus inside a matrix: the new matrix has exactly one tab stop on a real cell (no stale index from the old one). — test in Task 3 (rerender with other cells) and Task 4.
5. Tied values in ρ (spin rounded to the same rpm, many equal values): ties get their mean rank; all-equal gives null, not NaN. — test in Task 1.

---

### Task 1: Statistics — Spearman, the matrix, dependent pairs (and ρ in Plot)

**Files:** Modify `packages/analytics/src/correlation.ts`, `correlation.test.ts`; `apps/web/src/local/explore/words.ts`, `words.test.ts`, `ExploreNumbers.tsx`, `ExploreNumbers.test.tsx`, `MovesWithList.tsx`, `MovesWithList.test.tsx`, `ExplorePage.tsx` (pass ρ), `ExplorePage.test.tsx` (note wording), `ExploreGrid.tsx` (swap `relatedByDefinition` for `dependencyOf(...) !== null` until Task 4 deletes it).

**Interfaces — Produces:**
- `spearman(pairs: readonly { x: number; y: number }[]): number | null` — Pearson on average ranks (tied values share the mean of their ranks); null under `MIN_PAIRS` or when either side has one value only.
- `interface MatrixCell { input: MeasurementKey; outcome: MeasurementKey; n: number; r: number | null; rho: number | null; few: boolean }`
- `correlationMatrix(shots: readonly { id: string; m: object }[], inputs: readonly MeasurementKey[], outcomes: readonly MeasurementKey[]): MatrixCell[]` — row-major by outcome: for each outcome, for each input; from `pairsOf(shots, input, outcome)` (x = input).
- `interface Dependency { a: MeasurementKey; b: MeasurementKey; reason: string }`; `DEPENDENT_PAIRS: readonly Dependency[]`; `dependencyOf(a: MeasurementKey, b: MeasurementKey): string | null` (either order; null for a === b). Replaces `DEFINITION_GROUPS` and `relatedByDefinition` (removed). Reasons, exact:
  - carry–total, roll–total: `total is carry + roll`
  - ftp–ftt, ftp–clubPath: `the launch monitor computes face to path as face to target − club path`
  - smash–ballSpeed, smash–clubSpeed: `the launch monitor computes smash factor as ball speed ÷ club speed`
  - aoa–lowPoint: `a strong geometric link: the low point largely sets the attack angle`
  - dynamicLoft–spinLoft: `partly derived: spin loft is roughly dynamic loft − attack angle`
  - flightTime–height: `a strong physical link: higher shots stay in the air longer`
  - curve–lateral: `overlapping outcomes: curve is part of the lateral miss`
- `words.ts`: `dependencyNote(a, b): string | null` → `Dependent pair: ${reason}.` (replaces `definitionNote`).
- `ExploreNumbers` gains `rho: number | null`; when r and ρ exist it adds `<p className="explore-numbers__rho">Spearman ρ = {formatR(rho)}</p>` under the r line.
- `MovesWithList` tag text becomes `dependent`.

- [ ] Failing tests (`correlation.test.ts`):
  - `spearman`: y = x³ over x = 1..5 → exactly 1 while `correlate(...).r` < 1; reversed order → −1; x = [1, 2, 2, 3], y = [1, 2, 3, 4] → `3 / Math.sqrt(10)` (toBeCloseTo, 10); 2 pairs → null; x all 0.1 → null.
  - `correlationMatrix`: 2 inputs × 3 outcomes → 6 cells in outcome-major order; each r equals `correlate(pairsOf(...)).r`, each ρ equals `spearman(...)`; a key absent on every shot → n 0, r and ρ null; `few` under 5.
  - `dependencyOf`: each listed pair in both orders gives its reason; `('ballSpeed','clubSpeed')`, `('ftt','clubPath')`, `('ftp','spinAxis')`, `('ftp','ftp')` → null; `DEPENDENT_PAIRS` has 12 entries.
- [ ] Failing tests (web): `dependencyNote('total','carry')` = `'Dependent pair: total is carry + roll.'`, `('ftp','clubPath')` = `'Dependent pair: the launch monitor computes face to path as face to target − club path.'`, `('ballSpeed','clubSpeed')` null. `ExploreNumbers` with rho 0.88 shows `Spearman ρ = +0.88`; with r null shows no ρ line. MovesWithList: the dependent row's tag reads `dependent`. ExplorePage: club path against face to path note matches `/^Dependent pair: the launch monitor computes face to path/`, and the r panel shows `/^Spearman ρ = /`.
- [ ] Run `npx vitest run packages/analytics/src/correlation.test.ts apps/web/src/local/explore` — Expected: FAIL (missing exports / old wording).
- [ ] Implement; re-run — Expected: PASS. `npm run typecheck` — Expected: exit 0.

### Task 2: The five problems

**Files:** Create `apps/web/src/local/explore/problems.ts`, `problems.test.ts`.

**Interfaces — Produces:**
- `type ProblemId = 'direction' | 'compression' | 'trajectory' | 'distance' | 'geometry'`
- `interface NotablePair { input: MeasurementKey; outcome: MeasurementKey; key: boolean; purpose: string | null }`
- `interface Problem { id: ProblemId; label: string; question: string; inputs: readonly MeasurementKey[]; outcomes: readonly MeasurementKey[]; pairs: readonly NotablePair[]; note: string | null }`
- `PROBLEMS: readonly Problem[]` (in the order above); `PROBLEM_IDS`; `problemOf(id: ProblemId): Problem`; `notableOf(p: Problem, input, outcome): NotablePair | null`.

Values (spec table; labels Direction, Compression, Trajectory, Distance, Geometry):
- direction — question `Where the ball starts and how it curves`; inputs ftt, ftp, clubPath, impactLateral, spinLoft; outcomes launchH, spinAxis, curve, lateral; pairs ★ftt→launchH "Starting direction", ★ftp→spinAxis "Slice/draw diagnosis", ★impactLateral→spinAxis "Horizontal gear effect", ftp→curve "Severity of curvature", spinLoft→spinAxis "Sensitivity to face to path", ftt→lateral "Overall directional miss"; note `Face to path and lateral impact move spin axis together; each cell shows one at a time.`
- compression — `How well the strike transfers energy`; inputs dynamicLoft, spinLoft, aoa, impactVertical, impactLateral, lowPoint; outcomes smash, launchV; pairs dynamicLoft→smash "Compression", ★spinLoft→smash "Energy transfer", aoa→smash "Impact delivery", ★impactVertical→smash "Strike quality", ★impactLateral→smash "Centered contact", ★dynamicLoft→launchV "Excessive launch", lowPoint→smash "Ground-contact consistency"; note null.
- trajectory — `Why the ball climbs, balloons or drops`; inputs spinLoft, impactVertical, ballSpeed, launchV, spin; outcomes spin, height, descentV, flightTime; pairs ★spinLoft→spin "Spin generation", ★impactVertical→spin "Vertical gear effect", ballSpeed→spin "Speed-dependent spin", ★spin→height "Spin-induced climbing", ★launchV→height "Launch-induced height", spin→descentV "Stopping power", launchV→descentV "Trajectory control"; note null.
- distance — `What turns speed into carry and roll`; inputs clubSpeed, ballSpeed, smash, launchV, spin, descentV; outcomes carry, total, roll; pairs ★ballSpeed→carry "Distance potential", ★launchV→carry "Launch optimization", ★spin→carry "Spin optimization", smash→carry "Strike efficiency", ★descentV→roll "Ground performance"; note `Carry doesn't follow spin or launch in a straight line (there's a best amount), so read the scatter, not just r.`
- geometry — `How the club is delivered`; inputs swingH, swingV, aoa, lowPoint; outcomes clubPath, dynamicLoft; pairs ★swingH→clubPath "Swing direction", ★aoa→clubPath "Impact geometry", swingV→clubPath "Swing inclination", aoa→dynamicLoft "Delivery consistency", ★lowPoint→dynamicLoft (purpose null); note `Some of these are geometrically linked, so a strong r is partly expected.`

- [ ] Failing tests: the five ids in order; each problem's inputs and outcomes equal the spec table; every notable pair is a cell of its matrix (input in inputs, outcome in outcomes); the ★ pairs per problem are exactly the spec's (3, 4, 4, 4, 3); no cell of any matrix is a dependent pair (`dependencyOf(input, outcome) === null` for all); the only input that is also an outcome is spin in trajectory; `notableOf` finds ftp→spinAxis with purpose "Slice/draw diagnosis" and returns null for ftt→spinAxis.
- [ ] Run `npx vitest run apps/web/src/local/explore/problems.test.ts` — Expected: FAIL (module missing).
- [ ] Implement; re-run — Expected: PASS.

### Task 3: `ProblemMatrix` — the table

**Files:** Create `apps/web/src/local/explore/ProblemMatrix.tsx`, `ProblemMatrix.test.tsx`.

**Interfaces — Produces:**
- `interface MatrixCellView { input: string; outcome: string; self: boolean; text: string; sub: string; label: string; tooltip: readonly string[]; fill: string | null; few: boolean; key: boolean; current: boolean }`
- `interface ProblemMatrixProps { titleId: string; inputs: readonly { key: string; name: string }[]; outcomes: readonly { key: string; name: string }[]; cells: readonly MatrixCellView[]; onOpen(input: string, outcome: string): void }` — `cells` outcome-major, one per input × outcome.
- `ProblemMatrix(props)`: `<table aria-labelledby={titleId}>`; a corner cell, `<th scope="col">` per input, `<th scope="row">` per outcome. A self cell is a `<td data-self>` with "—" (aria-hidden) and visually hidden "Same measurement". Every other cell holds `<button type="button" aria-label={label} data-input data-outcome data-blank={fill === null} data-few data-key data-current>` with the r text, the sub line and, for key pairs, an aria-hidden ★; background from `fill` (faded when `few`). One tab stop: the current cell, else the first button. Arrow keys move to the nearest button in that direction, skipping self cells, and stay put at an edge; Home/End go to the row's first/last button. Enter/Space are the button's own. Hover or focus shows an aria-hidden tooltip (`data-role="tooltip"`) with the `tooltip` lines; leaving or blur hides it.

- [ ] Failing tests: the table is named by the title element; column headers are the input names and row headers the outcome names; one button per non-self cell, named by its label; the self cell is not a button and has the text "Same measurement"; data attributes for blank / few / key / current; click → `onOpen(input, outcome)`; only one button has tabIndex 0 — the current one, else the first; ArrowRight / ArrowLeft / ArrowDown / ArrowUp move focus and stop at the edges; with a self cell in row 0 column 4 (trajectory layout), ArrowRight from row 0 column 3 stays put and ArrowUp from row 1 column 4 stays put; Home / End go to the row's ends; focus shows the tooltip lines, blur hides them; rerendering with a different, smaller set of cells leaves exactly one tabIndex 0 on a button that exists.
- [ ] Run `npx vitest run apps/web/src/local/explore/ProblemMatrix.test.tsx` — Expected: FAIL.
- [ ] Implement; re-run — Expected: PASS.

### Task 4: The Matrix view in Explore; the grid goes

**Files:** Create `apps/web/src/local/explore/ExploreMatrix.tsx`. Modify `exploreView.ts`, `exploreView.test.ts`, `ExplorePage.tsx`, `ExplorePage.test.tsx`, `explore.css`, `packages/analytics/src/correlation.ts` + test, `packages/visualizations/src/index.ts`. Delete `ExploreGrid.tsx`, `packages/visualizations/src/CorrelationGrid.tsx`, `CorrelationGrid.test.tsx`.

**Interfaces:**
- Consumes: Task 1 `correlationMatrix`, `spearman`; Task 2 `PROBLEMS`, `problemOf`, `notableOf`, `ProblemId`; Task 3 `ProblemMatrix`, `MatrixCellView`.
- Produces: `ExploreShow = 'plot' | 'matrix'`; `ExploreView.problem: ProblemId` (default `'direction'`); `parseView` reads `show=matrix` and a valid `problem` (else defaults); `viewSearch` writes `show=matrix` only for the matrix and `problem` only when not `direction`. `ExploreMatrix({ view, shots, busy, picked, setPicked, onOpen(x, y) })`. Removed: `GRID_SECTIONS`, `GRID_KEYS`, `cellAxes`, `correlationGrid`, `GridCell`, `measuredKeys`, `CorrelationGrid` + its types.
- Cell view (from a `MatrixCell` and the problem): `label` = `${Input} and ${Outcome}: ` + parts joined by ', ': `r ${formatR(r)}, ${strength(r)}` or `no r`; `ρ ${formatR(rho)}` when rho; `${n} shot(s)`; `few shots` when few; `key relationship` when ★; the purpose when there is one; `shown in the plot` when current. `text` = `formatRShort(r)` or `—`; `sub` = `ρ ${formatRShort(rho)} · ${n}` when r, else `${n} shot(s)`. `tooltip` = [`${Input} → ${Outcome}`, purpose line (`★ ${purpose ?? 'Key relationship'}` for ★, plain purpose otherwise), `r = … · strength` or the reason (`Too few shots for r (3 needed)` / `No r: one of the two has the same value on every shot`), `Spearman ρ = …` when rho, `N shots have both`, `Few shots: read with care` when few and n > 0, `Shown in the plot` when current]. `fill` = `rColor(r)` or null. `current` = (input, outcome) is (x, y) or (y, x).
- Page: Show switch Plot / Matrix; in Matrix the controls row is Show and `Problem` (SegmentedControl, five labels); the panel shows the problem's name (`h2`, the table's title), its question, the hint "Click a cell to plot that pair.", a legend (`ul` "How to read the matrix": −1 / ramp / 0 / ramp / +1, "Fewer than 3 shots", "Fewer than 5 shots", "★ Key relationship"), the table (`key={problem.id}`), the problem's note, the excluded-shots note under All shots, and the not-causation note. Picks as the grid did (basis line + Clear only when a pick is active; few line under 5; prune effect). No shots in scope → EmptyState "No shots to compare", body "Try more sessions, or All shots.". A cell → Plot with x = input, y = outcome (problem kept).

- [ ] Failing tests (`exploreView.test.ts`): DEFAULT_VIEW has `show: 'plot', problem: 'direction'`; `show=matrix&problem=distance` parses; `problem=nonsense` → direction; `show=grid` → plot; `viewSearch` writes `show=matrix` and `problem=geometry`, and neither for a default plot.
- [ ] Failing tests (`ExplorePage.test.tsx`, a `the matrix` block replacing `the grid`):
  - Matrix puts `show=matrix` in the URL, hides Preset, X, Y and Colour, shows Problem with Direction pressed; the table named "Direction" has 20 buttons (missing measurements keep their cells).
  - `Face to path and Spin axis` is named `/^Face to path and Spin axis: r \+[01]\.\d\d, strong, ρ \+1\.00, 5 shots, key relationship, Slice\/draw diagnosis, shown in the plot$/`; `Lateral impact and Spin axis` ends `4 shots, few shots, key relationship, Horizontal gear effect`; `Face to target and Spin axis` is `no r, 5 shots`; `Face to target and Launch H: no r, 0 shots, key relationship, Starting direction` (Review Focus 1).
  - Problem → Trajectory: `problem=trajectory`; 19 buttons and the text "Same measurement"; Problem → Distance: the Distance note shows.
  - Clicking Face to path / Spin axis opens Plot: `x=ftp`, `y=spinAxis`, no `show`, Preset "Slice diagnosis".
  - From Distance, clicking Club speed / Carry opens `x=clubSpeed&y=carry&problem=distance`; Matrix again shows Distance.
  - Picks: carry in ("Picked 2 of 6", few line, Clear goes back); Stock only drops a picked excluded shot ("Picked 1 of 5"); it does not come back with All shots ("Picked 1 of 6") (Review Focus 2).
  - The excluded-shots note under All shots, gone under Stock only.
  - Plot → Matrix → Plot keeps X, Y, Colour and the pick.
  - A matrix link shows the legend (−1, 0, +1, Fewer than 3 shots, Fewer than 5 shots, Key relationship), the Direction note and the not-causation note.
  - Every Driver shot excluded with Stock only → "No shots to compare".
  - Focus a cell in Direction, switch to Geometry: exactly one cell button in the table has tabIndex 0 (Review Focus 4).
- [ ] Run `npx vitest run apps/web/src/local/explore packages` — Expected: FAIL.
- [ ] Implement, delete the grid files and exports, replace the grid CSS block with the matrix block; re-run — Expected: PASS. `npm test` — Expected: all pass. `npm run typecheck` — Expected: exit 0.

### Task 5: End to end, visual check, install

**Files:** Modify `e2e-local/explore.spec.ts` (the three grid tests become matrix tests).

- [ ] Replace the grid tests:
  - Matrix shows Direction; `Face to path and Spin axis` is named `/^Face to path and Spin axis: r \+[01]\.\d\d, (strong|moderate), ρ [+−][01]\.\d\d, 103 shots, key relationship, Slice\/draw diagnosis, shown in the plot$/`; Problem → Compression; clicking `Dynamic loft and Smash factor` opens `x=dynamicLoft&y=smash` with `problem=compression` and Preset "Iron compression".
  - Keyboard: focus `Face to target and Launch H`, ArrowRight → `Face to path and Launch H` focused, ArrowDown → `Face to path and Spin axis` focused, Enter → `x=ftp&y=spinAxis`.
  - The Explore tab reopens the matrix, on the same problem.
- [ ] Run `npm run e2e:local -- explore.spec.ts` — Expected: all pass. `npm run build:public && npm run verify:public` — Expected: clean.
- [ ] Screenshot each problem from the e2e data, look for overlap, clipping and wrapping; fix what's wrong.
- [ ] `npm run desktop:dist`; swap the installed app (old one to the scratchpad), relaunch.
