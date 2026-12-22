# Correlation grid — design

> **Superseded** by the problem matrices (`docs/superpowers/specs/2026-12-22-problem-matrices-design.md`), which replaced this grid before the branch merged. Kept for the record.

Second of the three explorer pieces (`2026-12-18-correlation-explorer-design.md`): (1) the explorer, (2) **this grid**, (3) the regression with flagged shots. Built on the same branch as the explorer, before it merges.

## Intent

The explorer answers one pair at a time. The grid shows r for every pair of measurements at once, for the club, sessions and shots in view, so relationships can be spotted without trying pairs by hand. A cell is a door: clicking it opens the explorer's plot on that pair.

## Approaches

- **A. Every pair, lower triangle (chosen by the user).** 26 measurements, 325 cells, about 38 px each; it scrolls. Shows the same-side pairs that 5 of the 11 presets use (low point vs attack angle, H-plane vs club path, dynamic loft vs smash, ball speed vs carry, spin vs descent angle).
- B. Club and strike down the side, Ball flight across the top: 169 bigger cells, no scrolling, but no same-side pairs. Rejected for that.
- C. The full square: every pair twice. Rejected: twice the cells, nothing new.

## Decided

- **Where:** inside Explore. A `Show` segmented control, Plot / Grid, starts the controls row. The URL carries `show=grid` (Plot is the default and is left out), so the tab reopens the grid like any other view. In Grid, Preset, X, Y and Colour are hidden: the grid doesn't use them.
- **Shots:** the scope's shots (club, sessions, stock/all). When picked shots remain in that scope, the grid uses only them: "Picked 6 of 63", with a Clear button. Under 5 shots, "Few shots: read with care".
- **Measurements:** the 26 the "What moves with" list uses (no altitude), Club and strike first, then Ball flight, in an order that keeps related measurements together. One with fewer than 3 values, or the same value on every shot, is left out and named under the grid.
- **Layout:** lower triangle. Row names on the left, column names along the diagonal above each column. A line separates the two sections, so the lower-left block is club against ball.
- **Cells:** blue for negative r, red for positive, fading into the background as r nears 0; strength capped so the printed r ("+.91") keeps 4.5:1 contrast. Blank under 3 shots with both values, faded under 5, dashed outline for pairs related by definition, a ring on the pair the plot shows now.
- **Hover or focus:** the two names, r with its strength word, the shot count, and the few-shots and by-definition notes.
- **Keyboard:** one tab stop; arrow keys move within the triangle, Home/End to a row's ends, Enter or Space opens the pair.
- **Opening a pair:** switches to Plot with that pair. A preset pair opens the preset's way round (so the Preset field names it); any other pair puts the column on X and the row on Y.
- **Legend:** a −1 · 0 · +1 bar and the three marks (blank, faded, dashed), plus the not-causation note.

## Non-goals

Reordering by clustering, p-values, the public web app, the regression (piece 3).

## Left to the builder

Exact cell size and margins, tooltip placement, the in-section order (as long as related measurements sit together).
