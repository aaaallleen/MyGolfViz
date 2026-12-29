# Leftover Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clear the accumulated small fixes in Explore, Compare, face impact, Gapping and dispersion, Progression, and the app and backend, each with a test.

**Architecture:** Independent, small changes grouped by area. Two of them change the API:
- `ClubCount.excluded`
- `ImportCommitResponse.session` becomes nullable

Both are followed by `npm run api:types`. Everything else is local to its component.

**Tech Stack:** React 19 + TS, Vitest (jsdom), Playwright, FastAPI + SQLAlchemy, pytest via uv.

**Spec:** `docs/superpowers/specs/2026-12-28-leftovers-design.md`. Item ids (E1, C2, G3, …) below refer to it. Where this plan is silent, the spec's wording decides.

## Global Constraints

- Every fix has a test that fails before it and passes after. The exceptions are pure test additions (G7, F1, F2, F4, F5), which are regression guards that pass on arrival, and caching (E6), which has no behaviour change. Each exception is ledgered as a ruling.
- No commits until the owner picks an option at the end, as for PR #31.
- Copy is exactly as written in the spec, with the typographic minus "−" and the middle dot "·" where the existing copy uses them.
- The public build must stay free of local code: `npm run build:public && npm run verify:public` clean.
- After any API schema change: `npm run api:types`, then `npm run api:types:check` clean.

## Review Focus

1. **Keep-picks with box picking:**
   - A non-Shift box replaces the whole pick, undrawn picks included.
   - Shift adds to it.
   - A click toggles a drawn shot without dropping undrawn picks.
2. **G1 SQL:**
   - The excluded count joins exclusions on the same (session, file sha256, source row) key that excluding uses.
   - A shot excluded twice, or a file imported into two sessions, must not double-count.
3. **A1:**
   - Deleting the empty new session must not touch an existing session or other files' blobs.
   - The UI must keep staged files when `session` is null.
   - The existing import result page must still work for real imports.
4. **P2:** with two quick scope changes and the first save failing, no error toast appears when the newer save succeeds, and the newest scope is the one saved last.
5. **E2:** the Escape and hover changes must not break the existing arrow, Home, End and Enter behaviour, or the single tab stop.

---

### Task 1: Explore picks, focus after opening a cell, old club links, pick hint (E1, E4, E12, E13)

**Files:**
- Modify: `apps/web/src/local/explore/ExplorePage.tsx`, `ExploreMatrix.tsx`, `exploreView.ts`, `words.ts`
- Test: `apps/web/src/local/explore/ExplorePage.test.tsx`, `exploreView.test.ts`, `words.test.ts`

**Interfaces:**
- Produces:
  - `exploreClub(club: string | null, rows: readonly SessionRow[]): string | null` in `exploreView.ts`. It returns the club when the library has it, else `defaultClub(rows)`.
  - `undrawnLine(n: number): string` in `words.ts`: "1 picked shot isn't drawn here" or "2 picked shots aren't drawn here".
  - `outOfScopeLine(n: number): string`: "1 picked shot isn't in these shots" or "2 picked shots aren't in these shots".

- [ ] **Step 1: Write the failing tests.**
  - `exploreView.test.ts`:
    - `exploreClub('Sand Wedge', rows)` → `'Driver'` when Driver has shots.
    - `exploreClub('7 Iron', rows)` → `'7 Iron'` when the library has it.
    - `exploreClub(null, rowsWithoutDriver)` → the most-shot club.
  - `words.test.ts`: the two new lines, singular and plural.
  - `ExplorePage.test.tsx`:
    - Rewrite "picks survive a colour change; a picked shot that is no longer drawn leaves the pick". New expectation: after picking a shot that lacks the new Y and switching Y, "1 picked shot isn't drawn here" shows. Switching Y back draws it as picked again (`aria-pressed="true"`).
    - Rewrite "Stock shots only drops a picked excluded shot from the pick". New expectation: under Stock the line says it isn't drawn, and under All shots it is picked again.
    - Matrix: rewrite "Stock shots only drops a picked excluded shot; it does not come back with All shots" so the pick comes back, and the matrix shows `outOfScopeLine(1)` under Stock.
    - New: picking 2 shots, then opening a 0-shot cell, then returning to Matrix keeps "Picked 2 of N".
    - New: with one undrawn pick, clicking a drawn dot adds it, and both remain (switch back to check).
    - New: Clear is enabled when the only picks are undrawn, and clears them.
    - New: Enter on a matrix cell leaves focus on the Show control's "Plot" button (`toHaveFocus()`).
    - New: a URL `?club=Sand%20Wedge` (a club not in the library) opens on Driver.
    - New: the pick hint contains "Enter picks" and "Shift+F10".
- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore`. Expected: the new and rewritten tests FAIL.
- [ ] **Step 3: Implement.**
  - **ExplorePage:**
    - Prune `picked` to ids in `loaded.shots`, in an effect keyed on the loaded shot ids.
    - `club = rows ? resolveClub(toScope({ ...view, club: exploreClub(view.club, rows) }), rows) : null`.
    - `onOpen` sets a ref flag. An effect on `view.show` focuses `.explore-controls [aria-label="Show"] button[aria-pressed="true"]` when the flag is set, then clears it.
  - **ExploreBody:**
    - Remove the prune effect.
    - `togglePicked(picked, id)` and `brushPicked(picked, ids, additive)` work on the full `picked` array.
    - Clear is `disabled={picked.length === 0}`.
    - Render `undrawnLine(picked.length − active.length)` in `.explore-pick` when it is above 0.
    - New hint copy: "Click dots to pick them, or drag a box. Shift-drag adds to the pick. Keys: arrows move between dots, Enter picks, Shift+F10 opens a shot's menu."
  - **ExploreMatrix:**
    - Remove the prune effect.
    - Show `outOfScopeLine` when picks aren't in scope.
    - Show Clear when `picked.length > 0`.
- [ ] **Step 4: Run** `npx vitest run apps/web/src/local/explore`. Expected: PASS.

### Task 2: Matrix cells (E2, E3, E5, E6)

**Files:**
- Modify: `apps/web/src/local/explore/ProblemMatrix.tsx`, `ExploreMatrix.tsx`, `explore.css`
- Test: `apps/web/src/local/explore/ProblemMatrix.test.tsx`, `ExplorePage.test.tsx`

**Interfaces:**
- Produces: `MatrixCellView` stays as is. `ProblemMatrix` adds `data-align="end"` to the last column's tooltip.

- [ ] **Step 1: Write the failing tests.**
  - `ProblemMatrix.test.tsx`:
    - Focus cell A, hover cell B (B's tooltip shows), leave B: A's tooltip shows again.
    - Escape on a focused cell hides its tooltip; moving with ArrowRight shows the next cell's.
    - The last column's tooltip has `data-align="end"`, and the others don't.
    - Rerender with a different `inputs` and `outcomes` set (no `key`): the tab stop is the current cell or the first cell, not the old position.
  - `ExplorePage.test.tsx` (matrix):
    - A cell whose input no shot has: its name contains "no shot has Club speed", and its sub line is "no data".
    - A cell where every shot has the same input: its name contains "every shot has the same", and its sub line is "no spread".
    - A cell with 1–2 shots keeps "N shots" and "too few shots".
    - The legend's blank item reads "No r: under 3 shots, or no spread".
- [ ] **Step 2: Run** `npx vitest run apps/web/src/local/explore`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **ProblemMatrix:**
    - Keep `hover` and `focus` positions apart, and show `hover ?? focus` unless `dismissed`.
    - Escape sets `dismissed`; the next focus or hover clears it.
    - Store `moved` together with a signature of the input and outcome keys, and ignore it when the signature differs.
  - **CSS:** `.explore-matrix__tip[data-align="end"] { left: auto; right: 0; transform: none; }`.
  - **ExploreMatrix:**
    - Build the blank-cell reason from `n` and from whether any basis shot has the input or outcome (`finiteValue`). For `n ≥ 3`, check which side has no spread with `pairsOf`.
    - Wrap `correlationMatrix` in `useMemo`, keyed on `problem.id` plus the basis ids.
- [ ] **Step 4: Run** `npx vitest run apps/web/src/local/explore`. Expected: PASS. Ledger a ruling for E6: no test, because nothing changes in behaviour.

### Task 3: Explore keyboard Exclude, legends, list, shared colours and link, saves-once test (E7–E11, E14, part of G9)

**Files:**
- Modify:
  - `apps/web/src/local/explore/ShotMenu.tsx`, `ExplorePage.tsx`, `MovesWithList.tsx`, `explore.css`
  - `apps/web/src/paths.ts`, `apps/web/src/pages/OverviewPage.tsx`
  - `packages/analytics/src/summary.ts`
- Create: `apps/web/src/exploreLink.ts`, `apps/web/src/sharedImports.test.ts`
- Test: `ExplorePage.test.tsx`, `MovesWithList.test.tsx`, `exploreView.test.ts`, `OverviewPage.test.tsx`, `packages/analytics/src/summary.test.ts`

**Interfaces:**
- Produces:
  - `exploreSessionLink(club: string, sessionId: string): string`, which returns `/explore?club=…&sessions=…`.
  - `mostUsedClub` moves to `exploreLink.ts`; `exploreView.ts` re-exports it.
  - `ShotMenuProps.fallbackFocus?: () => HTMLElement | null`.

- [ ] **Step 1: Write the failing tests.**
  - `ExplorePage.test.tsx`:
    - With Stock on: Shift+F10 on a dot, then Exclude shot. Focus ends on a dot inside the plot (`role="button"` within the plot group), not `document.body`.
    - Colour by face to path (signed): the legend `group` named "Colour by face to path" holds a "0" mark between two ramps.
    - The "saves once" test: after the first PATCH, wait 50 ms and assert still 1 call. Prove it with a temporary mutation that sends twice, which fails the test, then revert.
  - `MovesWithList.test.tsx`:
    - A row with `few: true` shows "few shots".
    - A positive row's bar background equals `DIVERGING_STOPS[2]`, and a negative row's equals `DIVERGING_STOPS[0]`.
  - `sharedImports.test.ts`: scan `apps/web/src/**/*.{ts,tsx}` outside `local/` (and outside tests) for static non-type `import … from '…/local/…'`. Expect none (fails today on `paths.ts` and `OverviewPage.tsx`).
  - `exploreView.test.ts`: `parseView` of `exploreSessionLink('Driver','s1')`'s query equals `{ ...DEFAULT_VIEW, club: 'Driver', picked: ['s1'] }`. This replaces the `sessionExploreSearch` test.
  - `summary.test.ts`: `summarize` of 200,000 values returns min and max without throwing.
- [ ] **Step 2: Run** `npx vitest run apps/web/src packages/analytics`. Expected: the new tests FAIL. The summary test may already pass; if so, it stays as a guard and gets a ruling.
- [ ] **Step 3: Implement.**
  - **ShotMenu:** `finalFocus` returns the element when `isConnected`, else `fallbackFocus?.() ?? true`.
  - **ExplorePage:** passes a fallback that finds the plot's `[tabindex="0"]` dot through a ref on `.explore-body`.
  - **Signed legend:** two half ramps with the formatted 0 between them, on a `role="group"` with the legend's name.
  - **MovesWithList:**
    - Add a "few shots" tag.
    - The bar's colour comes from inline `DIVERGING_STOPS`; drop the CSS colours.
  - **exploreLink.ts:**
    - `paths.ts` and `OverviewPage` import from it.
    - `sessionExploreSearch` is removed.
  - **Spreads:** replace the `Math.min(...xs)` and `Math.max(...xs)` in `ExploreBody` and in `summary.ts` with loops.
- [ ] **Step 4: Run** `npx vitest run apps/web/src packages/analytics`. Expected: PASS.

### Task 4: Nav history and Compare (C1, C2, C3)

**Files:**
- Modify:
  - `apps/web/src/layout/Nav.tsx`
  - `apps/web/src/local/compare/CompareDiagrams.tsx`, `ComparePage.tsx`, `compare.css`
  - `packages/analytics/src/trajectory.ts`
- Test: `apps/web/src/layout/Nav.test.tsx`, `apps/web/src/local/compare/ComparePage.test.tsx`, `packages/analytics/src/trajectory.test.ts`

- [ ] **Step 1: Write the failing tests.**
  - `Nav.test.tsx`: at `/compare?a=A&b=B`, the Compare link's href is `/compare?a=A&b=B`. At `/explore?x=1`, the Explore link's href is `/explore?x=1`. Elsewhere, they are bare.
  - `trajectory.test.ts`: `height: 0` gives `toBeNull()`.
  - `ComparePage.test.tsx`:
    - B with `launchV: -3, descentV: -1` (all present): no "Shot B has no trajectory data", and "Shot B's launch, apex and descent don't make a flight path, so it isn't drawn" shows.
    - In slot A, "Baseline" is not inside `.compare-slot__top`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Nav:** `useLocation`. When `location.pathname === item.to`, `to={{ pathname: item.to, search: location.search }}`.
  - **CompareDiagrams:** split the note by whether a value is missing.
  - **trajectory.ts:** `height <= 0` returns null.
  - **ComparePage:** move the Baseline span after `.compare-slot__top`.
- [ ] **Step 4: Run** `npx vitest run apps/web/src/layout apps/web/src/local/compare packages/analytics`. Expected: PASS.

### Task 5: Face impact (F1–F7)

**Files:**
- Modify: `packages/visualizations/src/diagrams/FaceImpact.tsx` (path as found), `apps/web/src/local/compare/CompareFaceImpact.tsx`
- Test: `packages/visualizations/src/diagrams.test.tsx`, `apps/web/src/local/compare/CompareFaceImpact.test.tsx`

- [ ] **Step 1: Write the tests.**
  - **Failing:**
    - **F3:** a mark at `{x: 7, y: -5}` has its cx in [0, 400] and its cy in [0, 280], `data-clamped="true"`, the note "Dots at the edge struck beyond the grid" shows, and the accessible name contains it.
    - **F6:** `faceGroups` with B before A returns A first, and the rendered marks put A last in the DOM (on top).
    - **F7:** a mark with `x: NaN` is not drawn and is not in the accessible name. The same applies to a selected shot with NaN.
  - **Guards (pass on arrival, each ruled):**
    - **F1:** the same Shot object in two slots: no `console.error`, and two marks.
    - **F2:** on a left-handed face, B's cx is greater than the face centre.
    - **F4:** the readout swatch has the slot colour.
    - **F5:** the Inspector names, exactly:
      - "Driver face seen face-on, right-handed. This shot struck 0.62 in toe and 0.30 in high. Fainter dots show 2 other shots."
      - "Driver face seen face-on, right-handed. No impact location measured for this shot."
- [ ] **Step 2: Run** `npx vitest run packages/visualizations apps/web/src/local/compare`. Expected: F3, F6 and F7 FAIL.
- [ ] **Step 3: Implement.**
  - Filter out non-finite values.
  - Clamp to `±(W/2 − r)/PX_PER_IN` and `±(H/2 − r)/PX_PER_IN`, with a dashed stroke and the note (visible, and in the name).
  - Sort each group in `faceGroups` by `SLOTS.indexOf`.
  - JSDoc: the id must be unique among marks.
- [ ] **Step 4: Run.** Expected: PASS.

### Task 6: Gapping, Last N with Stock (G1)

**Files:**
- Modify:
  - `apps/api/src/mygolfviz_api/queries.py`, `schemas.py`
  - `apps/web/src/local/api-types.ts` and `openapi.json` (via `npm run api:types`)
  - `packages/analytics/src/gapping.ts`, `apps/web/src/local/gapping/GappingPage.tsx`
  - Any test fixtures that build `ClubCount`
- Test: `apps/api/tests/test_sessions.py`, `packages/analytics/src/gapping.test.ts`, `apps/web/src/local/gapping/GappingPage.test.tsx`

**Interfaces:**
- Produces:
  - `ClubCount { club: string; count: number; excluded: number }`.
  - `gappingSessions(rows, basis, sessionId, shots: ShotsChoice = 'all')`.

- [ ] **Step 1: Write the failing tests.**
  - pytest: after excluding 2 of a session's Driver shots, that session row's Driver entry has `excluded == 2`, and other clubs have 0.
  - `gapping.test.ts`: four 7 Iron sessions, with every shot of s4 excluded. `'stock'` gives `['s1','s2','s3']`, and `'all'` gives `['s2','s3','s4']`.
  - `GappingPage.test.tsx`: under Stock and Last 3, a club whose newest session is all excluded draws from the 3 sessions before it (the Shots title says "from 3 sessions").
- [ ] **Step 2: Run** `npm run api:test` and `npx vitest run packages/analytics apps/web/src/local/gapping`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **SQL:** an outer join to `Exclusion` on (session_id, sha256, source_row), grouped per club.
  - **Schema:** add the field, then run `npm run api:types`.
  - **Analytics and page:** the `gappingSessions` choice; `GappingPage` passes `scope.shots` (in the memo deps).
  - **Fixtures:** update them with `excluded: 0`.
- [ ] **Step 4: Run** `npm run api:test`, `npm run api:types:check`, `npx vitest run`, and `npm run typecheck`. Expected: PASS.

### Task 7: Gapping and dispersion fixes (G2–G6)

**Files:**
- Modify:
  - `GappingPage.tsx`, `GappingTable.tsx`, `gapping.css`
  - `apps/web/src/state/reducer.ts`, `store.tsx`
  - `apps/web/src/local/progression/DispersionTile.tsx`
  - `apps/web/src/components/ShotPatternPanel.tsx`
- Test: `GappingPage.test.tsx`, `GappingTable` tests, `apps/web/src/reducer.test.tsx`, `DispersionTile.test.tsx`, `ShotPatternPanel.test.tsx`

- [ ] **Step 1: Write the failing tests.**
  - **G2:** a Driver shot with no carry is left out of the scope line's shot count.
  - **G3:** clear, then `setEllipseKind('all')`, then undo restores the staged files. Ellipse stays 'all'.
  - **G4:** the Shots cell's name is "3 few shots" (without the date text), and its description is still "3 shots from 3 Jan".
  - **G5:** `pointerEnter` with `pointerType: 'touch'` plus `mouseEnter` does not highlight the plot.
  - **G6:**
    - 4 shots at lateral 0 show "Shots in a line: no ellipse" side by side and in the overlaid legend.
    - The ShotPatternPanel caption for that club doesn't match /fewer than 3/.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** as in the spec.
- [ ] **Step 4: Run** `npx vitest run apps/web`. Expected: PASS.

### Task 8: Missing tests, e2e cleanup and tidy-ups (G7, G8, the rest of G9)

**Files:**
- Test:
  - `packages/analytics/src/dispersion.test.ts`, `gapping.test.ts`, `progression.test.ts`
  - `apps/web/src/local/useEllipsePreference.test.tsx`, `ShotPatternPanel.test.tsx`
  - `packages/visualizations/src/SpreadPlot.test.tsx`, `DispersionTile.test.tsx`, `ProgressionPage.test.tsx`
  - `e2e/privacy.spec.ts`, `e2e-local/gapping.spec.ts`, `e2e-local/helpers.ts`
- Modify:
  - `packages/visualizations/src/SpreadPlot.tsx` and its callers (drop `label`)
  - `apps/web/src/local/progression/scope.ts` (comment)
  - `GappingPage.tsx` (memoised `chosenSession`)

- [ ] **Step 1:** Add the G7 guards listed in the spec. They are expected to pass on arrival, and each one gets a ruling. One that fails is a real bug: fix it and ledger the fix.
- [ ] **Step 2:** G8:
  - `putSetting(page, key, value)` in `e2e-local/helpers.ts`.
  - `afterEach` in `gapping.spec.ts` resets `ellipse.kind` to `'sd1'` and `gapping.scope` to its default.
- [ ] **Step 3:** G9 tidy-ups. Typecheck is the guard for the dropped prop, and the existing tests cover the rest. Ruling: no new tests.
- [ ] **Step 4: Run** `npx vitest run`, `npm run typecheck`, `npm run e2e:local -- gapping.spec.ts`, and `npm run build:e2e && npm run e2e -- privacy.spec.ts`. Expected: PASS.

### Task 9: Progression focus and scope saves (P1, P2)

**Files:**
- Modify: `apps/web/src/local/progression/ProgressionPage.tsx`, `MetricTile.tsx` (if needed)
- Test: `ProgressionEditing.test.tsx`, `ProgressionPage.test.tsx`

- [ ] **Step 1: Write the failing tests.**
  - **P1:**
    - After "Move Carry later", that button has focus.
    - Moving a tile to the end moves focus to its "earlier" button.
    - After "Remove Spin", the next tile's Remove button has focus.
    - Removing the last tile moves focus to Add tile.
  - **P2:**
    - With the first `putSetting('progression.scope')` deferred, two scope changes give 1 call. Resolving it gives a 2nd call with the newest scope.
    - When the first save rejects and a newer one is queued, there is no toast.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A `pendingFocus` ref, focused in `useLayoutEffect` on the layout.
  - A small `serialSaver(send)` helper, used for both the layout and the scope.
- [ ] **Step 4: Run** `npx vitest run apps/web/src/local/progression`. Expected: PASS.

### Task 10: App and backend (A1–A6)

**Files:**
- Modify:
  - `apps/api/src/mygolfviz_api/routers/imports.py`, `schemas.py`, `__main__.py`, `storage.py`, `security.py`, `app.py`
  - `package.json` (`local` script)
  - `apps/web/vite.config.ts`
  - `apps/web/src/local/ImportDestination.tsx`, `ImportResultPage.tsx`
  - `apps/web/src/components/ViewErrorBoundary.tsx`
- Create: `apps/web/devProxy.ts`, `apps/web/devProxy.test.ts`
- Test:
  - `apps/api/tests/test_imports.py`, `test_lifecycle.py`, `test_security.py`, `test_static.py`
  - `ImportDestination.test.tsx`, `apps/web/src/shell.boundary.test.tsx`

- [ ] **Step 1: Write the failing tests.**
  - **A1:**
    - A new session whose only file fails gets `session is None`, and the sessions list doesn't include it.
    - Adding to an existing session with all files failing keeps that session.
    - The web side keeps staged files and shows "Nothing was imported" with the reasons.
  - **A2:** in local mode, the boundary text contains "Your sessions are safe in your library."
  - **A3:**
    - A spawned backend with the env token prints a stderr line mentioning `MYGOLFVIZ_TOKEN`, without its value.
    - The `local` script contains `env -u MYGOLFVIZ_TOKEN`.
  - **A4:**
    - `--data-dir` under a regular file exits 4.
    - `main()` with a server run that raises returns 4.
    - `SystemExit(3)` from the server maps to 4.
  - **A5:** a monkeypatched `fcntl.fcntl` sees `F_FULLFSYNC` on a directory fd, and it falls back when that raises.
  - **A6:**
    - `devProxy` rejects a foreign Origin and accepts none or its own.
    - The `set-cookie` header names `mygolfviz_token_<port>`.
- [ ] **Step 2: Run** `npm run api:test` and `npx vitest run apps/web`. Expected: FAIL.
- [ ] **Step 3: Implement** as in the spec, then run `npm run api:types`.
- [ ] **Step 4: Run** `npm run api:test`, `npm run api:types:check`, `npx vitest run`, and `npm run typecheck`. Expected: PASS.

### Task 11: Whole-branch verification

- [ ] **Run:**
  - `npm test`
  - `npm run typecheck`
  - `npm run api:test`
  - `npm run api:types:check`
  - `npm run build:public && npm run verify:public`
  - `npm run build:local && npm run verify:local`
  - `npm run e2e:local`
  - `npm run build:e2e && npm run e2e`
- [ ] **Expected:** all PASS. Any e2e failure caused by the changes (e.g. Explore picks, the import result) is fixed with its test.
