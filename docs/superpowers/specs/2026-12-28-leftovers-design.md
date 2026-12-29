# Leftover fixes — design

Branch `fix/leftovers`, cut from `feat/correlation-explorer` (PR #31, open) because several fixes touch Explore. Once #31 merges, this branch's PR shows only these fixes.

## Intent

Clear the small items that piled up in `TODO.md` (branch `docs/todo`) and in the final reviews of Explore (PR #31), Compare face impact (#30), Compare (#26), Gapping and dispersion (#27), Progression, and the app and backend. The owner asked to "fix all the left over small details". Each fix gets a test, per the owner's standing rule.

## Decided by the owner (2026-12-28)

- **Explore picks are kept.** A picked shot stays picked until Clear, or until it leaves the loaded shots (another club, or sessions that no longer include it). Changing X or Y, Stock only, excluding a shot, or opening a matrix cell no longer drops it. Picked shots the plot can't draw are counted on screen and come back on a pair they have. This also settles the explorer's earlier ruling "picks hidden by a temporary Y change don't come back".
- **Gapping, Last N with Stock only:** a session counts toward a club's last N only if it has at least one stock (not excluded) shot of that club.

## My calls, told to the owner before starting

- The header's "Load Session CSV" stays a new-session button. Pointing it at the open session would preselect "add to this session", and files landing in the wrong session cost more than one extra click. The Files panel already adds files to the open session.
- Not in this pass:
  - The tall sticky scope bar on phones, since phones aren't in v1.
  - Release prep and branch cleanup, which the owner deferred.
  - The owner's own decisions: splash speed, the + button style, the copy review, and the Gen 2 CSV check.
- The TypeScript 5.9 pin in `tools/api-typegen` is dropped only if openapi-typescript now supports the TypeScript 7 API.

## Approaches

- **A. One branch and one plan, grouped by area, built inline with one fresh review at the end (chosen).** This is the flow the last three pieces used. The items are small and independent, and one app reinstall covers them all.
- **B. One branch and PR per area.** The history is cleaner, but it means five reviews and five reinstalls for about 45 small changes.
- **C. Fix items only when an area is next touched.** The list keeps growing, which is what the owner asked to end.

## Explore

- **E1 Picks kept**, as decided above:
  - `ExplorePage` prunes picks only to the loaded shots' ids.
  - The prune effects in `ExploreBody` and `ExploreMatrix` go.
  - Toggle and brush work on the whole pick, not the drawn part.
  - Clear is enabled whenever anything is picked.
  - When picked shots aren't drawn, the plot says so under the basis line: "2 picked shots aren't drawn here". The matrix says "2 picked shots aren't in these shots".
  - The numbers use the drawn picks, or every drawn shot when none of the picks is drawn.
- **E2 Matrix hover box:**
  - Hover and keyboard focus are tracked separately. Hover wins while the pointer is over a cell, and the focused cell's box returns when the pointer leaves.
  - Escape hides the box until focus or hover moves.
  - The last column's box is aligned to the cell's right edge (`data-align="end"`), so it stays on screen in narrow windows.
- **E3 Blank matrix cells say why**, in the name, the hover box and the small line under the dash:

  | Case | Hover box | Small line |
  |---|---|---|
  | No shot has the input, the outcome, or both | "No shot has Club speed" or "No shot has both" | "no data" |
  | 1–2 shots | "Too few shots for r (3 needed)" | e.g. "2 shots" |
  | 3+ shots, no spread | "No r: every shot has the same Spin loft" | "no spread" |

  The legend's blank swatch reads "No r: under 3 shots, or no spread".
- **E4 Focus after opening a cell:** when a cell opens the plot, focus moves to the Show control's pressed "Plot" button instead of falling to the page.
- **E5 `ProblemMatrix` resets itself:** its remembered keyboard position and hover box belong to one set of inputs and outcomes. A different set starts fresh even without the parent's `key`.
- **E6 Matrix numbers are cached:** `correlationMatrix` runs again only when the problem or the basis shots change.
- **E7 Keyboard Exclude with Stock on:** when the menu's dot is gone after it closes, focus goes to the plot's current tab stop instead of the page.
- **E8 Colour legend for a measurement:**
  - A signed (diverging) scale shows 0 between two half ramps, as the matrix legend does.
  - The legend is a `role="group"` with its name, so screen readers announce it.
- **E9 What moves with:** a row with fewer than 5 shots carries a "few shots" tag.
- **E10 Shared colours:** the list's bars take their colours from `DIVERGING_STOPS` instead of copies in `explore.css`.
- **E11 No shared module imports local code:**
  - `mostUsedClub` and the session's Explore link move to `apps/web/src/exploreLink.ts`.
  - The link is `/explore?club=…&sessions=…`, and Explore fills in the defaults.
  - A guard test fails if a module outside `local/` statically imports from `local/` (type-only imports are fine).
- **E12 Pick hint** adds: "Keys: arrows move between dots, Enter picks, Shift+F10 opens a shot's menu."
- **E13 Old links:** a club in the URL that the library no longer has falls back to Driver, or the most-shot club when there is no Driver. It no longer goes straight to the most-shot club.
- **E14 The "saves once" test** waits after the first save, so a late second save would fail it.

## Compare and face impact

- **C1 No duplicate history entry from a nav tab.**
  - Today, clicking Compare (or Explore) while already on that page pushes the bare path, and the page then replaces it with the remembered set.
  - Fix: when the current path is the item's own path, a nav link points at the current URL (path and query). React Router then replaces instead of pushing.
  - This applies to every nav item, so Explore gets the same fix.
- **C2 "Has no trajectory data" only when data is missing.**
  - When all four values are present but they don't make a flight (`trajectoryCurve` returns null), the note reads "Shot B's launch, apex and descent don't make a flight path, so it isn't drawn".
  - `trajectoryCurve` also returns null for an apex of 0 or below, which today draws a flat or upside-down curve.
- **C3 Shot A's label stops wrapping:** the Baseline tag moves out of the label row onto its own line under it, so A's label row matches the others.
- **F1–F7 Face impact:**
  - **F1 Test:** the same Shot object in two slots gives no React key warning, and both dots are drawn.
  - **F2 Test:** on a left-handed face, B's toe strike is drawn right of centre.
  - **F3 Off-face strikes** (in `FaceImpactDiagram`, so the Inspector gets it too):
    - A strike beyond the drawing is clamped to the edge and drawn with a dashed outline.
    - A visible note reads "Dots at the edge struck beyond the grid", and the accessible name says the same.
    - Readouts keep the true values.
  - **F4 Test:** the readout swatch has the slot colour.
  - **F5 Test:** the Inspector's accessible name is pinned, both with an impact location and without.
  - **F6 A on top:** `faceGroups` sorts each face's shots by slot, so A is on top whatever order the shots arrive in.
  - **F7 Bad values:**
    - The diagram drops marks, the selected shot and the other shots when their values aren't finite numbers, both from the drawing and from the accessible name.
    - The mark type's comment says each id must be unique.

## Progression

- **P1 Focus after moving or removing a tile:**
  - After a move, focus returns to the same button on the moved tile. If that button is now disabled (the tile reached an end), focus goes to the opposite move button.
  - After a remove, focus goes to the next tile's Remove button, else the previous tile's, else Add tile.
- **P2 Scope saves are queued like layout saves:**
  - One save is in flight at a time, and the newest change waits.
  - A failure shows its message only when nothing newer is waiting. As today, a scope that fails to save isn't rolled back.
  - Both saves use one small serial saver.
- **Stays for now:** the TypeScript 5.9 pin in `tools/api-typegen`. openapi-typescript 7.13.0 (latest) still requires TypeScript `^5.x` and uses the TypeScript 5 API, which the root's TypeScript 7.0.2 doesn't expose.

## App and backend

- **A1 No empty session from a failed import:**
  - For a new session, if no file was imported, the backend deletes the session and answers `session: null`. The API types are regenerated.
  - The import page then keeps the staged files and shows "Nothing was imported", with each file's reason and a way back to try again.
- **A2 Error screen in the Mac app:** in local mode the error screens say "Your sessions are safe in your library." instead of "still loaded in this tab".
- **A3 `MYGOLFVIZ_TOKEN`:**
  - `npm run local` runs the backend without it (`env -u MYGOLFVIZ_TOKEN`).
  - The backend prints a warning to stderr, without the value, when it takes its token from the environment. `npm run dev:local` still uses the variable on purpose (README).
- **A4 Exit code 4 for every startup failure:**
  - This covers a data folder that can't be made, a lock error other than "already running", and any failure after the port line.
  - uvicorn's own exit code 3 is mapped to 4, so the Mac app never reads it as "already running".
- **A5 Folder syncs use F_FULLFSYNC:**
  - They use the full flush when the platform has it, falling back to `os.fsync`.
  - Checked on this Mac: APFS accepts it on a directory.
- **A6 Dev only:**
  - The Vite dev proxy adds the token only to requests with no Origin or with the dev server's own Origin.
  - The token cookie's name includes the port (`mygolfviz_token_<port>`), so `npm run local` and the Mac app stop overwriting each other's sign-in.

## Gapping and dispersion

- **G1 Last N with Stock only**, as decided:
  - The backend's per-club count in a session row gains `excluded`, the number of that club's excluded shots in the session. The API types are regenerated.
  - `gappingSessions` takes the Shots choice. Under Stock it keeps a session for a club only when `count − excluded > 0`.
  - `GappingPage` passes `scope.shots`.
  - *My call:* Progression and Explore keep their rule (a session with any shot of the club counts). The owner's decision was about Gapping, and Progression's Mishit tile counts excluded shots on purpose.
- **G2 Gapping's shot count** is the sum of the rows' carry counts, so shots without carry are left out.
- **G3 Clear's undo survives a view change:**
  - "Is the state still cleared?" looks at the data fields only, not the object's identity.
  - Undo keeps the current Ellipse and landing choices.
- **G4 Shots cell:** the hidden "Shots source" text becomes `hidden` (still read as the cell's description through `aria-describedby`), so it no longer joins the cell's name.
- **G5 Hover only where there is hover:**
  - The row highlight CSS sits inside `@media (hover: hover) and (pointer: fine)`.
  - The row's highlight handlers react only to mouse pointers, so a tap no longer leaves a row highlighted.
- **G6 Shots in a line:**
  - The Dispersion tile shows "Shots in a line: no ellipse" instead of a bare "—", both side by side and in the overlaid legend.
  - The session page's shot-pattern caption no longer says "fewer than 3 shots" for clubs whose 3+ shots lie in a line.
- **G7 Missing tests:**
  - Every-shot ellipse: the farthest shot sits on the edge.
  - `kind` passes through `dispersionByClub` and `dispersionBySession`.
  - Tighter `gapToNext` tolerance.
  - Consistency `n` with missing lateral.
  - Ellipse preference null value.
  - The pattern caption.
  - SpreadPlot's every-shot ellipse stays inside its viewBox.
  - The Dispersion tile's empty fallback.
  - Overlaid view saves the scope.
  - The public e2e clicks Every shot and stays clean.
- **G8 The gapping e2e resets its saved choices** (`ellipse.kind`, `gapping.scope`) after each test, through a `putSetting` helper.
- **G9 Tidy-ups:**
  - Drop SpreadPlot's unused `label` prop.
  - Replace the large-array `Math.min/Math.max` spreads in `ExplorePage` and `analytics/summary.ts` (the bounded ones over sessions or clubs stay).
  - Compute `chosenSession` from the already ordered sessions, memoised.
  - Fix the stale `shotsQueryIds` comment.
  - Already done before this pass: the tile's locale and the README indent.

## Non-goals

- Nothing new beyond the items above.
- No change to Progression's or Explore's session rule.
- No phone layout work.
- No release, signing or branch cleanup.
