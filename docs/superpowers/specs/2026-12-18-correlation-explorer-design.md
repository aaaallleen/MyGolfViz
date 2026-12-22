# Correlation explorer — design

First of three planned pieces: (1) **this explorer**, (2) a correlation grid (matrix) across all metrics, (3) a regression with flagged outlier shots. Pieces 2 and 3 are out of scope here. Progress tracking of medians and variability already exists in Progression.

## Intent and the why

The app answers "what happened on this shot?" (Inspector, Compare). The explorer answers **"why does this keep happening?"** — first for the user's driver slice. You plot one metric against another for one club, see how tightly they move together (r, trend line), colour the dots by a third metric to separate causes (e.g. face-to-path vs. gear effect from heel/toe strikes), and **pick shots** to ask a narrower question: "these shots look alike on X but curved differently — what else changed?"

On the user's own data (3 sessions, 63 driver shots) spin axis correlates with face-to-path at r = +0.91 (n = 60), face-to-target +0.81, lateral impact +0.34 (n = 27), club speed +0.17, club path +0.11. The explorer should show this on day one.

## Goals

**Where**
- Mac app / local build only (`VITE_APP_MODE === 'local'`). Nothing in the public web app.
- A new nav tab **Explore** at `/explore`, placed after Gapping: Sessions, Progression, Compare, Gapping, Explore, +, Help.
- Inside a session: an **Explore** link on the session's Overview page opens `/explore` limited to that session and the club currently shown there (or the session's most-used club).

**Scope bar** (same controls and behaviour as Progression's `ScopeBar`)
- Club (one club at a time), Sessions (Last 3/6/10/20/All, Choose…), Shots (All shots / Stock shots only). No Band control.
- Shots come from `listLibraryShots({ club, sessionIds })`; "Stock shots only" drops `excluded` shots, the same filter Progression applies (today a private `pick()` in `packages/analytics/src/progression.ts`; export it rather than copy it).
- The explorer keeps its own scope; it does not inherit Progression's saved scope. **Default: All shots** (the user's Progression scope is saved as Stock, and the day-one figures below are over all shots; with Stock, lateral impact drops to r = 0.22).

**Axes, presets and colour**
- X and Y: any measurement in `MEASUREMENT_KEYS` (label from `fieldDef`, values formatted with `formatMeasurement`).
- Preset menu: choosing one sets X and Y. Grouped as below; default view for a new visit is **Slice diagnosis** on the club chosen.

  | Preset | X | Y |
  |---|---|---|
  | Slice diagnosis | Face to path (`ftp`) | Spin axis (`spinAxis`) |
  | Start direction | Face to target (`ftt`) | Launch H (`launchH`) |
  | Horizontal gear effect | Lateral impact (`impactLateral`) | Spin axis |
  | Vertical gear effect | Vertical impact (`impactVertical`) | Spin (`spin`) |
  | Iron compression | Dynamic loft (`dynamicLoft`) | Smash factor (`smash`) |
  | Excessive launch | Dynamic loft | Launch V (`launchV`) |
  | Distance efficiency | Ball speed (`ballSpeed`) | Carry (`carry`) |
  | Energy transfer | Club speed (`clubSpeed`) | Ball speed |
  | Low-point control | Low point (`lowPoint`) | Attack angle (`aoa`) |
  | Swing geometry | H-plane (`swingH`) | Club path (`clubPath`) |
  | Stopping power | Spin | Descent angle (`descentV`) |

  Changing X or Y by hand after a preset shows the preset menu as "Custom".
- Colour: **None**, **Session** (one colour per session, with a legend), or **any measurement** (a continuous scale with a legend showing min and max in the metric's units; signed metrics such as lateral impact use a diverging scale centred on 0, e.g. heel ↔ centre ↔ toe). A shot missing the colour value is drawn hollow.

**The plot**
- One dot per shot that has both X and Y. Shots missing either are not drawn and are counted: "60 of 63 shots have both".
- Least-squares trend line over the drawn shots (or over the picked shots when any are picked).
- Hover/focus a dot: session name and date, shot number, X and Y values, colour value.

**Numbers beside the plot**
- n ("60 of 63 shots have both").
- Pearson r to two decimals with a plain-word strength: |r| ≥ 0.7 strong, ≥ 0.4 moderate, ≥ 0.2 weak, else none.
- The trend in plain words, e.g. "Each 1° more face to path goes with 2.9° more spin axis" (slope with both metrics' units; direction words from the metrics' conventions). The user's driver data gives ≈ 2.87; don't pin a test to it.
- "Few shots" warning when n < `FEW_SHOTS` (5); no r or trend line when n < 3.
- A fixed note under the numbers: correlation is not causation.
- A "related by definition" note when X and Y are both in {face to path, face to target, club path} or both in {smash factor, ball speed, club speed}: the monitor computes face to path as face to target − club path, and smash as ball speed ÷ club speed (verified on the user's data to 0.1° and 0.006).

**Picking shots**
- Click a dot to pick or unpick it; drag a box on the plot to pick every dot inside it (adds to the current pick with Shift, replaces without). **Clear** unpicks all. Picked dots are emphasised, the rest fade.
- With shots picked, the numbers (n, r, trend line, plain-word trend) describe the picked shots only, labelled "Picked 6 of 60".
- **What moves with Y** list, **always shown** beside the plot: every other measurement's r against the Y metric, strongest |r| first, each with its n. With nothing picked it covers every drawn shot ("All 60 shots") — on the user's driver data with Y = spin axis this is the day-one view: face to path +0.91, face to target +0.81, lateral impact +0.34, club speed +0.17, club path +0.11. With shots picked it covers only the picked shots ("Picked 6 of 60"). Metrics with n < 3, or with no spread among those shots (r undefined, e.g. altitude), are omitted. The list is in **two sections** (the user's choice): **Club and strike** first (fields in the `club` and `impact` groups of `fields.ts`: face to path, face to target, club path, dynamic loft, attack angle, spin loft, club speed, smash, H-plane, V-plane, low point, lateral and vertical impact), then **Ball flight** (the `ball` group: spin, spin axis, launch H/V, curve, lateral, carry, total, roll, apex, flight time, descent angle, ball speed). Each section is ranked on its own; the Y metric itself is left out; environment fields (altitude) are left out. Reason: ball-flight results such as curve and lateral follow from spin axis and would otherwise crowd the top, hiding the likely causes. Rows whose metric is related to Y by definition (the face-to-path and smash triples above) carry the same "related by definition" mark. Same "few shots" warning. *(My call: the list is the day-one answer, so it can't wait for a pick.)*
- **Open in Compare** when 1–4 shots are picked: navigates to `/compare` with the picked shots as A, B, C, D in the order they were picked, so the first shot picked is the baseline A. (A drag-box pick adds its shots left to right.)
- Picking is not saved; changing club, sessions or axes keeps picked shots that are still drawn.

**Excluding and opening a shot**
- Right-click (or long-press) a dot, or use a menu on the focused dot: **Exclude shot** / **Include shot**, and **Open in Shot Inspector**.
- Exclude uses the existing saved exclusion: `patchExclusions(sessionId, { exclude: [shotId] })` (and `include` to undo). The explorer's shots update at once; with "Stock shots only" on, the shot leaves the plot. If that session is the one currently loaded in the app store, the store's exclusion set must be updated too, so the session pages don't show stale state or later overwrite the change.
- Open in Shot Inspector navigates to `/sessions/:id/inspect` with that shot selected. The Inspector has no way to open a given shot from a link today, so this adds one (e.g. a `?shot=<id>` search param read by `SessionRoute` after loading, then `select(id)`).

**Remembered**
- Club, sessions choice, stock/all, X, Y and colour live in the URL search params (like Compare), so Back works and a link reopens the view. The bare `/explore` reopens the last view (like Compare's remembered set), else Driver (or the first club in the library) with Slice diagnosis.

## Non-goals

- The correlation grid (matrix) and regression/residuals — later pieces.
- The public web app.
- Saving picked shots or named shot groups.
- Any new backend endpoint; existing `/api/v1/shots`, `/sessions/:id/exclusions` and settings cover it.

## Anti-goals

- Presenting correlation as cause. The not-causation note and the definition note are always visible where they apply.
- Drawing or counting a missing value as 0.
- A second list of left-out shots: the explorer uses the app-wide Exclude only.

## Constraints

- Charts are hand-written SVG in `packages/visualizations` (no chart library); follow `DispersionPlot` / `TrendChart` conventions (theme tokens from `theme.ts`, `role="img"` + an accessible name, `data-*` hooks for tests).
- Statistics go in `packages/analytics` with unit tests (Pearson r, least-squares fit, the "what moves with Y" ranking). Non-finite values count as missing.
- Measurements from the API are loosely typed (`m: Record<string, unknown>`); treat absent and non-numeric as missing.
- Tests with every change: unit (analytics, the plot component, the page) and `e2e-local`.
- Copy follows the app's existing style: plain words, sentence case.

## Approaches

1. **Hand-written SVG scatter in `packages/visualizations`, stats in `packages/analytics`, page in `apps/web/src/local/explore/`** (picked). Matches every existing chart and the package split; brushing and picking are small enough to write directly.
2. Add a charting library (e.g. visx with a brush) — rejected: every other chart is hand-written SVG, and a library would bring its own look and a dependency for one page.
3. Compute correlations in the Python backend — rejected: a few hundred shots compute instantly in the browser, and the stats belong with the existing analytics package.

## Left to the builder

Exact layout and spacing (follow Progression/Compare), colour scales (from the existing theme), dot sizes, the drag-box interaction details, the keyboard path for picking and the dot menu (must exist; shape is the builder's call), how the scope bar is shared with Progression (reuse or extract), and the remembered-view storage key.
