# Compare: face impact diagram — design

Small change. Adds a face-impact picture to the Compare page, next to the existing side view, ball-flight top view and delivery top view.

## Intent

See where each compared shot struck the face, on the face itself. The table already lists lateral and vertical impact with the change from A; this adds the picture so a toe-vs-centre strike is obvious at a glance. Comparisons are normally the same type of club, so the common case is one face with two to four dots.

## Goals

- A **Face impact** section after "Delivery (top view)" in `CompareDiagrams`.
- One dot per shot in its slot colour (A, B, C, D), with its letter, on the face-on head drawing the Inspector's Impact tab already uses.
- Shots of the same head type (driver / wood / hybrid / iron, via `clubCategory`) share one face. Only when the head types differ is there one face per head type, side by side (stacking on narrow windows), each titled by head type ("Driver face", "Iron face").
- A readout under the drawing, one line per shot, like the delivery view: `A 0.42 in toe · 0.10 in high`, so overlapping dots stay readable.
- A note per shot with no impact data: "Shot B has no impact location". No dot, nothing estimated.

## Non-goals

- No new numbers: the table already carries impact lateral/vertical and their deltas.
- No session-wide impact cloud (the Inspector's "Show session impacts") on Compare.

## Approaches

1. **Extend `FaceImpactDiagram` with an optional list of coloured, labelled marks** (picked). The head drawing, grid, toe/heel labels and handedness mirroring stay in one place; the Inspector keeps using `selected`/`others` unchanged.
2. A separate `FaceImpactOverlay` component: duplicates the head drawing, or needs it pulled out into a shared piece first; more code for no visible difference.
3. Always draw on A's face: rejected by the user, since a strike placed on the wrong head outline misreads how close it is to the edge.

## Decisions (my calls; correct any)

- **Handedness:** every face is drawn the way A's session is set (toe on the same side everywhere). Impact is measured toe/heel, so a left-handed B still lands correctly on a face drawn right-handed.
- **Face order:** the face holding A first, then by the earliest slot in each.
- **A on top:** dots are drawn D → A, so the baseline is never hidden.
- **Faces with no measured dots aren't drawn:** if B is a 7 Iron with no impact data, only the driver face shows, plus B's note. If no shot has impact data, the section shows only the notes.
- **Accessible label:** each face's `aria-label` names every shot it shows and where it struck.

## Tests

- `packages/visualizations`: `FaceImpactDiagram` with marks draws one coloured dot per mark with its letter, keeps the current Inspector rendering when no marks are passed, mirrors for left-handed.
- `apps/web` `CompareDiagrams` / `ComparePage`: one face for same-type shots, two faces for Driver vs 7 Iron, missing-impact notes, readout lines.
- `e2e-local/compare.spec.ts`: the Face impact section appears with a dot per shot.

## Left to the builder

Dot radius and letter size, the exact readout wording (reusing `formatMeasurement`), and the CSS for the side-by-side faces.
