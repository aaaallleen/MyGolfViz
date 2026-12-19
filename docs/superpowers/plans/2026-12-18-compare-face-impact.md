# Compare: Face Impact Diagram Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Face impact" section to the Compare page that draws each compared shot's strike on the club face, one dot per shot in its slot colour.

**Architecture:** `FaceImpactDiagram` (visualizations package) gains an optional `marks` list of coloured, lettered dots; the Inspector's `selected`/`others` path is untouched. A new app component `CompareFaceImpact` groups the compared shots by head type (`clubCategory`), draws one face per group that has measured strikes, lists a readout line per shot, and notes shots with no impact data. `CompareDiagrams` renders it last, with A's session handedness passed down from `ComparePage`.

**Tech Stack:** React 19 + TypeScript, inline SVG, Vitest + Testing Library, Playwright (`e2e:local`).

**Spec:** `docs/superpowers/specs/2026-12-18-compare-face-impact-design.md`

## Global Constraints

- Section heading text: `Face impact` (an `h2`, after "Delivery (top view)").
- Slot colours come from `SLOT_COLORS` in `apps/web/src/local/compare/CompareDiagrams.tsx`; never new colours.
- Missing-data copy: `Shot B has no impact location` (slot letter varies). A shot counts as having an impact location only when **both** `impactLateral` and `impactVertical` are non-null. Nothing is estimated or drawn at 0.
- Every face is drawn with A's session handedness (`ShotDetail.session.handedness`).
- Faces ordered by the earliest slot they hold (A's face first). Within a face, A's dot is drawn last (on top).
- A face is drawn only for a head type with at least one measured strike. Face titles (`h3`, e.g. `Driver face`) appear only when there are two or more faces.
- Readout line per drawn shot: `Shot A 0.65 in toe · 0.02 in low` — `Shot ${slot} ` + `formatImpact(lateral, vertical)` from `@fsa/domain`.
- No layout shift for the Inspector: `FaceImpactDiagram` with no `marks` renders exactly as today.

## Review Focus

1. **The same shot in two slots** (`?a=A&b=A`): both dots drawn at the same spot, A on top, two readout lines — test in Task 2.
2. **Only one impact coordinate present** (lateral but vertical null): no dot, the "no impact location" note — test in Task 2.
3. **Left-handed A, right-handed B, same club:** one face drawn left-handed (toe on the right), B's toe strike plots on the right of centre — test in Task 2.
4. **No shot has impact data:** the section shows its heading and a note per shot, no face SVG — test in Task 2; the existing "both show labels, diagrams and the table" test (fixture `M` has no impact) must keep its 3-SVG count.
5. **Club names that aren't driver/wood/hybrid** (e.g. "Wedge" vs "7 Iron"): both fall to `iron` and share one face — test in Task 2.

---

### Task 1: Coloured, lettered marks on `FaceImpactDiagram`

**Files:**
- Modify: `packages/visualizations/src/FaceImpact.tsx`
- Modify: `packages/visualizations/src/index.ts` (export the new type)
- Test: `packages/visualizations/src/diagrams.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface FaceImpactMark { id: string; label: string; letter: string; color: string; x: number; y: number }
  export interface FaceImpactDiagramProps {
    category: ClubCategory;
    handedness: Handedness;
    selected?: { x: number; y: number } | null; // default null
    others?: { x: number; y: number }[];        // default []
    showOthers?: boolean;                        // default false
    marks?: FaceImpactMark[];                    // default []; drawn in reverse so marks[0] is on top
  }
  ```
  `label` is the accessible name (`Shot A`), `letter` is drawn inside the dot (`A`). Exported from `@fsa/visualizations` as `type FaceImpactMark`.

- [ ] **Step 1: Write the failing tests** (append to `diagrams.test.tsx`, reusing its `face`, `role`, `roles`, `num` helpers)

```tsx
const MARKS = [
  { id: 'A', label: 'Shot A', letter: 'A', color: '#EAF0EC', x: 0.65, y: -0.02 },
  { id: 'B', label: 'Shot B', letter: 'B', color: '#C08CFF', x: -0.3, y: 0.2 },
];

test('face impact marks: one coloured, lettered dot per mark, first mark on top', () => {
  const { container } = render(<FaceImpactDiagram category="driver" handedness="right" marks={MARKS} />);
  const dots = roles(container, 'impact-mark');
  expect(dots.map((d) => d.getAttribute('data-shot-id'))).toEqual(['B', 'A']); // A drawn last
  const a = dots[1]!;
  expect(a.querySelector('circle')).toHaveAttribute('fill', '#EAF0EC');
  expect(a.textContent).toBe('A');
  const cx = num(role(container, 'face-center')!, 'x1');
  const cy = num(role(container, 'face-center-h')!, 'y1');
  expect(num(a.querySelector('circle')!, 'cx')).toBeCloseTo(cx - 0.65 * 40, 5);
  expect(num(a.querySelector('circle')!, 'cy')).toBeCloseTo(cy + 0.02 * 40, 5);
  expect(roles(container, 'selected-impact')).toHaveLength(0);
  expect(roles(container, 'other-impact')).toHaveLength(0);
});

test('face impact marks: left-handed mirrors the marks', () => {
  const { container } = render(<FaceImpactDiagram category="iron" handedness="left" marks={MARKS} />);
  const a = container.querySelector('[data-role="impact-mark"][data-shot-id="A"] circle')!;
  expect(num(a, 'cx')).toBeCloseTo(num(role(container, 'face-center')!, 'x1') + 0.65 * 40, 5);
});

test('face impact marks: the accessible name lists every mark', () => {
  render(<FaceImpactDiagram category="driver" handedness="right" marks={MARKS} />);
  expect(screen.getByRole('img')).toHaveAccessibleName(
    'Driver face seen face-on, right-handed. Shot A struck 0.65 in toe and 0.02 in low. Shot B struck 0.30 in heel and 0.20 in high.',
  );
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run packages/visualizations/src/diagrams.test.tsx`
Expected: the three new tests FAIL (no `impact-mark` elements; `marks` not a prop); existing face tests PASS.

- [ ] **Step 3: Implement `marks` in `FaceImpact.tsx`**

Make `selected`, `others`, `showOthers` optional with the defaults above. Draw marks after the selected-impact circle, in a `<g>` per mark with `data-role="impact-mark"` and `data-shot-id={id}`: a `circle` r=9, `fill={color}`, `stroke={BALL_EDGE}` strokeWidth 2, and a centred `text` (`letter`, fontSize 11, fontWeight 700, fill `BALL_EDGE`, `FONT`, `dominantBaseline="central"`, `pointerEvents="none"`). Iterate `[...marks].reverse()`. Accessible name: when `marks.length > 0`, replace the selected/no-impact sentence with one ` ${label} struck ${formatMeasurement('impactLateral', x)} and ${formatMeasurement('impactVertical', y)}.` per mark in `marks` order (not reversed); otherwise keep today's sentence. Export `FaceImpactMark` from `index.ts`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run packages/visualizations/src/diagrams.test.tsx apps/web/src/components`
Expected: all PASS (the Inspector's Impact tab tests still pass with the props now optional).

- [ ] **Step 5: Commit** (only once the user has OK'd commits on this branch)

```bash
git add packages/visualizations/src/FaceImpact.tsx packages/visualizations/src/index.ts packages/visualizations/src/diagrams.test.tsx
git commit -m "feat(visualizations): coloured, lettered impact marks on the face diagram"
```

---

### Task 2: Face impact section on the Compare page

**Files:**
- Create: `apps/web/src/local/compare/CompareFaceImpact.tsx`
- Create: `apps/web/src/local/compare/CompareFaceImpact.test.tsx`
- Modify: `apps/web/src/local/compare/CompareDiagrams.tsx` (new `handedness` prop; render the section last)
- Modify: `apps/web/src/local/compare/ComparePage.tsx` (pass `aFound.session.handedness`)
- Modify: `apps/web/src/local/compare/compare.css`
- Test: `apps/web/src/local/compare/ComparePage.test.tsx`, `e2e-local/compare.spec.ts`

**Interfaces:**
- Consumes: `FaceImpactDiagram`, `type FaceImpactMark` from `@fsa/visualizations` (Task 1); `SLOT_COLORS` from `./CompareDiagrams`; `clubCategory`, `formatImpact`, `type ClubCategory`, `type Handedness`, `type Shot` from `@fsa/domain`.
- Produces:
  ```ts
  export interface FaceGroup { category: ClubCategory; shots: { slot: Slot; shot: Shot }[] }
  /** Shots with both impact coordinates, grouped by head type, groups ordered by their earliest slot; input order kept inside a group. */
  export function faceGroups(shots: { slot: Slot; shot: Shot }[]): FaceGroup[];
  export function CompareFaceImpact(props: { shots: { slot: Slot; shot: Shot }[]; handedness: Handedness }): JSX.Element;
  // CompareDiagrams props become: { shots: { slot: Slot; shot: Shot }[]; handedness: Handedness }
  ```
  `SLOT_COLORS` stays in `CompareDiagrams.tsx`; `CompareFaceImpact.tsx` imports it (`CompareDiagrams` imports `CompareFaceImpact` — move `SLOT_COLORS` to `compareState.ts`-adjacent `slotColors.ts` only if the circular import trips Vite/Vitest).

- [ ] **Step 1: Write the failing component tests** in `CompareFaceImpact.test.tsx`

Build `Shot`s with a small helper (`club`, `impactLateral`, `impactVertical`, everything else null — mirror `toShot` output; check `packages/domain` for an existing test factory first and reuse it). Tests:

```tsx
test('same head type: one face, a dot and a readout per shot, no face title', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.65, -0.02), s('B', 'Driver', -0.3, 0.2)]} />);
  expect(screen.getByRole('heading', { name: 'Face impact' })).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  expect(document.querySelectorAll('[data-role="impact-mark"]')).toHaveLength(2);
  expect(screen.getByText('Shot A 0.65 in toe · 0.02 in low')).toBeInTheDocument();
  expect(screen.getByText('Shot B 0.30 in heel · 0.20 in high')).toBeInTheDocument();
});

test('different head types: one titled face each, A\'s first', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', '7 Iron', 0.1, 0), s('B', 'Driver', 0.4, 0.3), s('C', '6 Iron', -0.2, 0.1)]} />);
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Iron face', 'Driver face']);
  const [iron, driver] = screen.getAllByRole('img');
  expect(iron).toHaveAttribute('data-category', 'iron');
  expect([...iron!.querySelectorAll('[data-role="impact-mark"]')].map((m) => m.getAttribute('data-shot-id'))).toEqual(['C', 'A']);
  expect(driver).toHaveAttribute('data-category', 'driver');
});

test('a shot missing either coordinate gets a note, no dot, and its head type no face', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.65, -0.02), s('B', '7 Iron', 0.4, null)]} />);
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.getByText('Shot B has no impact location')).toBeInTheDocument();
  expect(screen.queryByText(/^Shot B .* in /)).toBeNull();
});

test('no shot has impact data: heading and notes only', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', null, null), s('B', 'Driver', null, null)]} />);
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('Shot A has no impact location')).toBeInTheDocument();
  expect(screen.getByText('Shot B has no impact location')).toBeInTheDocument();
});

test('the same shot in two slots draws two dots, A on top', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Driver', 0.2, 0.1), s('B', 'Driver', 0.2, 0.1)]} />);
  expect([...document.querySelectorAll('[data-role="impact-mark"]')].map((m) => m.getAttribute('data-shot-id'))).toEqual(['B', 'A']);
});

test('left-handed: the face is mirrored, toe on the right', () => {
  const { container } = render(<CompareFaceImpact handedness="left" shots={[s('A', 'Driver', 0.5, 0), s('B', 'Driver', 0.2, 0)]} />);
  const x = (r: string) => Number(container.querySelector(`[data-role="${r}"]`)!.getAttribute('x'));
  expect(x('toe-label')).toBeGreaterThan(x('heel-label'));
});

test('a wedge and an iron share the iron face', () => {
  render(<CompareFaceImpact handedness="right" shots={[s('A', 'Wedge', 0.1, 0), s('B', '7 Iron', 0.2, 0)]} />);
  expect(screen.getAllByRole('img')).toHaveLength(1);
});

test('faceGroups orders groups by earliest slot and keeps input order inside', () => {
  const g = faceGroups([s('A', 'Driver', 0, 0), s('B', '7 Iron', 0, 0), s('C', 'Driver', 0, 0), s('D', '7 Iron', null, 0)]);
  expect(g.map((x) => [x.category, x.shots.map((y) => y.slot)])).toEqual([['driver', ['A', 'C']], ['iron', ['B']]]);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run apps/web/src/local/compare/CompareFaceImpact.test.tsx`
Expected: FAIL — module `./CompareFaceImpact` not found.

- [ ] **Step 3: Implement `faceGroups` and `CompareFaceImpact`**

Markup: `<section className="compare-diagram compare-face-impact"><h2>Face impact</h2><div className="compare-faces">` then one `<div className="compare-face">` per group holding an optional `<h3>` (`${NAME[category]} face`, NAME = Driver/Wood/Hybrid/Iron, only when `groups.length > 1`), the `FaceImpactDiagram` (`marks` from the group's shots: `{ id: slot, label: 'Shot ' + slot, letter: slot, color: SLOT_COLORS[slot], x, y }`), and a `<ul className="compare-readout">` of `<li>` with an `aria-hidden` swatch span and the readout text. After the faces, a `<p className="compare-note">` per shot without an impact location, in slot order.

- [ ] **Step 4: Add the CSS** to `compare.css`

`.compare-faces` a grid `repeat(auto-fit, minmax(240px, 1fr))`, gap 16px; `.compare-face .fsa-face-impact` max-width 400px; `.compare-face h3` matching the `.compare h2` style at 12px; `.compare-readout` list styled like `DeliveryOverlay`'s legend (no bullets, column, gap 4px, 13px, swatch 8px circle in the slot colour via inline `background`).

- [ ] **Step 5: Run to verify they pass**

Run: `npx vitest run apps/web/src/local/compare/CompareFaceImpact.test.tsx`
Expected: PASS.

- [ ] **Step 6: Wire it in, with a failing page test first**

Add to `ComparePage.test.tsx`:

```tsx
test('the face impact section draws both shots on A\'s handedness', async () => {
  const LEFTY = { ...LATER, handedness: 'left' } as SessionRow;
  FIXTURES.A = detail(shotOut('A', 'Driver', '7', { ...M, impactLateral: 0.65, impactVertical: -0.02 }), LEFTY);
  FIXTURES.B = detail(shotOut('B', 'Driver', '3', { ...M, impactLateral: -0.3, impactVertical: 0.2 }), EARLIER);
  renderAt(['/compare?a=A&b=B']);
  expect(await screen.findByRole('heading', { name: 'Face impact' })).toBeInTheDocument();
  const face = screen.getByRole('img', { name: /^Driver face seen face-on, left-handed/ });
  expect(face.querySelectorAll('[data-role="impact-mark"]')).toHaveLength(2);
});
```

Run `npx vitest run apps/web/src/local/compare/ComparePage.test.tsx` — the new test FAILS. Then add `handedness: Handedness` to `CompareDiagrams`, render `<CompareFaceImpact shots={shots} handedness={handedness} />` after the Delivery section, and pass `handedness={aFound.session.handedness}` from `ComparePage`. Re-run: all PASS, including the existing `toHaveLength(3)` SVG count (fixture `M` has no impact).

- [ ] **Step 7: Extend the e2e test**

In `e2e-local/compare.spec.ts`, test `from the Compare tab: empty → pick A → pick B`: after the table assertions, assert `page.getByRole('heading', { name: 'Face impact' })` is visible, and that the page shows exactly one of: a face image (`getByRole('img', { name: /face seen face-on/ })`) or the two `has no impact location` notes. Check which first-shot rows the picker selects (A from `FlightScope Golf Session Sept 19 2022.csv`, B from `FlightScope Golf Session.csv`, whose first row is `0.65, -0.02`) and tighten the assertion to the real outcome — expected: one face with B's dot, readout `Shot B 0.65 in toe · 0.02 in low`, and `Shot A has no impact location`.

Run: `npm run build:local && npm run e2e:local -- e2e-local/compare.spec.ts`
Expected: PASS, no CSP violations.

- [ ] **Step 8: Full check**

Run: `npm run typecheck && npm test`
Expected: no type errors; all Vitest suites PASS.

- [ ] **Step 9: Commit** (only once the user has OK'd commits on this branch)

```bash
git add apps/web/src/local/compare e2e-local/compare.spec.ts
git commit -m "feat(compare): face impact diagram, one face per head type"
```
