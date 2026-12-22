# Problem matrices — design

Replaces the correlation grid (`2026-12-20-correlation-grid-design.md`) on the same branch, before it merges. The explorer (`2026-12-18-correlation-explorer-design.md`) is unchanged apart from the notes below.

## Intent

One triangle of 325 cells answers "what correlates with what", not "why does my driver slice". The user's plan organises the numbers around five golf problems instead: each is a small rectangular matrix with the inputs (what the player controls or how the strike happened) across the top and the outcomes down the side. A cell is still a door to the scatter, which is where nonlinear relationships show up.

## Approaches

- **A. One matrix at a time, picked with a Problem switch (chosen).** Follows the user's sketch ("select a diagnostic category to display its relevant variables"). The matrix is drawn as an HTML table: rows and columns are real headers for a screen reader, long names wrap, and CSS does the layout.
- B. All five stacked on one page. Rejected: the user's sketch picks one, and five tables of three numbers per cell is a long scroll.
- C. Reshape the SVG triangle into rectangles. Rejected: three numbers per cell and wrapping names would need hand-measured text; a table gets both for free.

## Decided

- **The triangle goes.** `CorrelationGrid` (SVG), `correlationGrid`, `measuredKeys` and `GRID_*` are removed. `rColor` stays for cell colour.
- **Where:** Explore's `Show` switch reads Plot / Matrix (`show=matrix`). In Matrix the controls row holds Show and a `Problem` switch: Direction / Compression / Trajectory / Distance / Geometry. The URL carries `problem=` whenever it isn't Direction, in Plot too, so going back to Matrix after opening a cell returns to the same problem.
- **The five matrices (inputs across → outcomes down):**

  | Problem | Inputs | Outcomes |
  |---|---|---|
  | Direction | Face to target, face to path, club path, lateral impact, spin loft | Launch H, spin axis, curve, lateral |
  | Compression | Dynamic loft, spin loft, attack angle, vertical impact, lateral impact, low point | Smash factor, launch V |
  | Trajectory | Spin loft, vertical impact, ball speed, launch V, spin | Spin, apex height, descent angle, flight time |
  | Distance | Club speed, ball speed, smash factor, launch V, spin, descent angle | Carry, total, roll |
  | Geometry | H-plane, V-plane, attack angle, low point | Club path, dynamic loft |

- **Key relationships (★)** — the user's primary pairs: Direction: face to path → spin axis, face to target → launch H, lateral impact → spin axis. Compression: dynamic loft → launch V, spin loft → smash, vertical impact → smash, lateral impact → smash. Trajectory: spin loft → spin, vertical impact → spin, launch V → apex, spin → apex. Distance: ball speed → carry, spin → carry, launch V → carry, descent → roll. Geometry: H-plane → club path, attack angle → club path, low point → dynamic loft.
- **Purposes** (from the user's first tables) show on hover and in the cell's name, e.g. face to path → spin axis "Slice/draw diagnosis".
- **Cell:** r large ("+.91"), then "ρ +.88 · 60" (Spearman and the shot count). Fill from r: the same blue/grey/red as before. Under 3 shots with both: no fill, "—" and the count. Under 5: faded. A measurement against itself (spin in Trajectory) is not a button and reads "Same measurement". Columns never disappear: a measurement with no data leaves its cells empty with the reason.
- **Shots:** the scope's shots (club, sessions, Stock / All). Picked shots in scope narrow it, with "Picked 6 of 63" and Clear, as in the grid; a pick that leaves the scope is dropped.
- **Statistics:** Pearson r as before; Spearman ρ is Pearson on average ranks (ties share their mean rank), null under 3 shots or with no spread. Missing values are dropped pair by pair. ρ is also added under r in Plot's numbers.
- **Opening a cell:** Plot with the input on X and the outcome on Y.
- **Keyboard:** one tab stop per matrix (the plotted pair if it's there, else the first cell); arrows move between cells, skipping the self cell; Home/End go to a row's ends; Enter/Space open.
- **Notes under the matrix:** Direction — face to path and lateral impact move spin axis together; each cell shows one at a time. Distance — carry doesn't follow spin or launch in a straight line (there's a best amount), so read the scatter, not just r. Geometry — some of these are geometrically linked, so a strong r is partly expected. Plus the not-causation note and the excluded-shots note as in the grid.
- **Dependent pairs**, the user's list, each with its reason: carry–total and roll–total (total is carry + roll), face to path–face to target and face to path–club path (face to path is face to target − club path), smash–club speed and smash–ball speed (smash is ball speed ÷ club speed), attack angle–low point, dynamic loft–spin loft, flight time–apex height, curve–lateral. Shown as a "dependent" tag in What moves with and a note in Plot's numbers. Ball speed–club speed and face to target–club path are no longer flagged: both are measured, neither is computed from the other. No matrix cell is a dependent pair.
- **Left/right signs** are already left negative, right positive; impact is toe +, heel −, high +, low −. No change.

## Non-goals

Ball model and wind filters (not in the exports), automatic outlier removal (manual Exclude + Stock shots only is the user-selectable exclusion, off by default), multi-variable models (piece 3), secondary priority levels, the public web app.

## Left to the builder

Cell size, the tooltip's placement, the question line under each problem's name.
