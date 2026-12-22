# Correlation Grid Implementation Plan

> **Superseded** by the problem matrices (`docs/superpowers/specs/2026-12-22-problem-matrices-design.md`), which replaced this grid before the branch merged. Kept for the record.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Grid view in Explore that shows r for every pair of measurements as a lower triangle; a cell opens the plot on that pair.

**Architecture:** The r for each pair comes from `@fsa/analytics` (`correlationGrid`, `measuredKeys`, built on `correlate`). A hand-written SVG `CorrelationGrid` in `@fsa/visualizations` draws cells as buttons, with names, tooltip and keyboard movement. The Explore page gains `show=grid` in its URL view, a Plot / Grid segmented control, and an `ExploreGrid` panel that feeds the component.

**Tech Stack:** React 19 + TS, Vitest (node + jsdom), Playwright `e2e-local`.

**Spec:** `docs/superpowers/specs/2026-12-20-correlation-grid-design.md` (extends `2026-12-18-correlation-explorer-design.md`).

## Global Constraints

- Local/Mac build only: nothing new in the public bundle (`npm run build:public && npm run verify:public` stays clean).
- Measurements: the 26 `LIST_SECTIONS` keys (no altitude); a missing value is never 0 (`finiteValue`).
- r needs at least `MIN_PAIRS` (3) shots with both values; "few" is under `FEW_SHOTS` (5).
- Colours from the existing diverging poles (`#5598E7` negative, `#E66767` positive) over `SURFACE`; printed r keeps ≥ 4.5:1 against its cell.
- Plot is the default view: `show` is written to the URL only for `grid`, so existing explorer URLs are unchanged.
- No commits during execution (the user commits when they choose).

## Review Focus

1. A scope where a measurement is missing on every shot (impact data absent): it must be left out and named, not drawn as a row of blanks.
2. Picked shots that leave the scope (Stock only, exclusion) while the grid shows: the grid must fall back to all shots, never use a stale pick.
3. Keyboard movement at the triangle's edges (top of a column, end of a row, last row): focus stays on a real cell.
4. A preset pair clicked from either side of the diagonal opens the preset's way round; any other pair opens column → X, row → Y.
5. Switching Plot → Grid → Plot keeps X, Y, Colour and the pick.

---

### Task 1: Grid statistics

**Files:** Modify `packages/analytics/src/correlation.ts`; Test `packages/analytics/src/correlation.test.ts`

**Interfaces — Produces:**
- `measuredKeys(shots: readonly { m: object }[], keys: readonly MeasurementKey[]): MeasurementKey[]` — keys with at least `MIN_PAIRS` finite values that are not all equal, in input order.
- `interface GridCell { row: MeasurementKey; col: MeasurementKey; n: number; r: number | null; few: boolean }`
- `correlationGrid(shots: readonly { id: string; m: object }[], keys: readonly MeasurementKey[]): GridCell[]` — lower triangle, row-major: for i = 1..k−1, j = 0..i−1, `row = keys[i]`, `col = keys[j]`, from `correlate(pairsOf(shots, col, row))`.

- [ ] Failing tests: `correlationGrid` gives k(k−1)/2 cells in row-major order; each r equals `correlate` for that pair; n counts shots with both; `few` under 5; r null under 3; fewer than 2 keys → `[]`. `measuredKeys` drops a key that is missing, has under 3 values, or one repeated value (including 0.1 ×3).
- [ ] Run `npx vitest run packages/analytics/src/correlation.test.ts` — Expected: FAIL (not exported).
- [ ] Implement; re-run — Expected: PASS.

### Task 2: `rColor` and the `CorrelationGrid` component

**Files:** Modify `packages/visualizations/src/scatterColors.ts`, `packages/visualizations/src/index.ts`; Create `packages/visualizations/src/CorrelationGrid.tsx`; Tests `scatterColors.test.ts`, `CorrelationGrid.test.tsx`

**Interfaces — Produces:**
- `R_COLOR_CAP = 0.65`; `rColor(r: number): string` — the pole (`DIVERGING_STOPS[0]` for r < 0, `[2]` for r > 0) blended over `SURFACE` at `min(|r|, 1) × R_COLOR_CAP`; r = 0 gives `SURFACE`.
- `interface GridCellView { row: string; col: string; r: number | null; text: string; label: string; tooltip: readonly string[]; few: boolean; byDefinition: boolean }`
- `interface CorrelationGridProps { keys: readonly string[]; names: Readonly<Record<string, string>>; cells: readonly GridCellView[]; current: { row: string; col: string } | null; sectionBreak: number | null; ariaLabel: string; onOpen(row: string, col: string): void }` (`sectionBreak`: index in `keys` of the second section's first key).
- `CorrelationGrid(props)`: `<svg role="group">`, one `<rect role="button" data-cell data-row data-col>` per cell, `data-blank` (r null), `data-few`, `data-definition`, `data-current`; `data-role` `row-label`, `col-label` (column names along the diagonal, rotated −45°), `section-break`, `tooltip`, `focus-ring`.

- [ ] Failing tests (`scatterColors`): `rColor(0)` is `SURFACE`; negative is blue-dominant, positive red-dominant; stronger |r| moves further from `SURFACE`; |r| > 1 clamps; INK on `rColor(±1)` ≥ 4.5:1.
- [ ] Failing tests (`CorrelationGrid`): one button per cell named by its label, inside the named group; blank / few / by-definition / current attributes; click → `onOpen(row, col)`; keyboard — Tab enters at the first cell, Arrow keys move within the triangle and stop at its edges, Home/End go to the row's ends, Enter and Space open; focus shows the tooltip lines, blur hides them; row and column names drawn; one cell and zero cells render without NaN.
- [ ] Run `npx vitest run packages/visualizations/src/scatterColors.test.ts packages/visualizations/src/CorrelationGrid.test.tsx` — Expected: FAIL.
- [ ] Implement; re-run — Expected: PASS.

### Task 3: The Grid view in Explore

**Files:** Modify `apps/web/src/local/explore/exploreView.ts`, `words.ts`, `ExplorePage.tsx`, `explore.css`; Create `apps/web/src/local/explore/ExploreGrid.tsx`; Tests `exploreView.test.ts`, `words.test.ts`, `ExplorePage.test.tsx`

**Interfaces — Consumes:** Task 1 and Task 2 exports. **Produces:**
- `ExploreView.show: 'plot' | 'grid'` (default `'plot'`); `parseView` reads `show`; `viewSearch` adds `show=grid` only for grid.
- `GRID_SECTIONS: readonly { title; keys }[]` — the `LIST_SECTIONS` keys, reordered so related measurements sit together; `GRID_KEYS` flattens it.
- `cellAxes(row, col): { x, y }` — a preset pair in either orientation gives the preset's x/y; otherwise `{ x: col, y: row }`.
- `formatRShort(r)`: `'+.91'`, `'−.42'`, `'.00'`, `'+1'` / `'−1'` when it rounds to ±1.00.

- [ ] Failing tests (`exploreView`, `words`): `show` round-trips and is left out for plot; `GRID_SECTIONS` holds exactly the `LIST_SECTIONS` keys per section; `cellAxes` for slice from both sides, and for a non-preset pair; `formatRShort` cases.
- [ ] Failing tests (`ExplorePage`): the `Show` control's Grid puts `show=grid` in the URL and hides Preset/X/Y/Colour; cells are buttons named "Face to path and Spin axis: r +…"; clicking that cell opens the plot as Slice diagnosis; a non-preset cell opens column → X, row → Y; picked shots carry into the grid ("Picked 2 of 6") with Clear; a measurement no shot has is named under "Not shown"; Stock only drops a picked excluded shot from the grid's basis.
- [ ] Run `npx vitest run apps/web/src/local/explore` — Expected: FAIL.
- [ ] Implement `ExploreGrid` (basis line, few-shots line, Clear, hint, grid, legend −1 · 0 · +1 with blank/faded/dashed marks, "Not shown" note, not-causation note) and the switch in `ExplorePage`; re-run — Expected: PASS.

### Task 4: End to end

**Files:** Modify `e2e-local/explore.spec.ts`

- [ ] Add: Grid shows the face to path × spin axis cell; clicking it opens the plot on Slice diagnosis; from the keyboard (focus a cell, arrow, Enter) opens a pair; the Explore tab reopens the grid.
- [ ] Run `npm run e2e:local -- explore.spec.ts` — Expected: all pass. Then `npm test`, `npm run typecheck`, `npm run build:public && npm run verify:public` — Expected: clean.
