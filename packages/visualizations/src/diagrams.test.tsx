import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FaceImpactDiagram } from './FaceImpact';
import { HEAD_SPECS } from './heads/specs';
import { scoreLines } from './heads/shape';
import { SPIN_DISPLAY_SLOWDOWN, SpinBallDiagram } from './SpinBall';

const num = (el: Element, a: string) => Number(el.getAttribute(a));
const role = (c: HTMLElement, r: string) => c.querySelector(`[data-role="${r}"]`);
const roles = (c: HTMLElement, r: string) => Array.from(c.querySelectorAll(`[data-role="${r}"]`));
/** Drawn angle of a line above the horizontal, in degrees. */
const lineAngle = (el: Element) =>
  (Math.atan2(num(el, 'y1') - num(el, 'y2'), num(el, 'x2') - num(el, 'x1')) * 180) / Math.PI;


test('spin ball (3000, 10): readouts and Derived tags', () => {
  const { container } = render(<SpinBallDiagram spin={3000} spinAxis={10} />);
  const t = container.textContent!.replace(/\s+/g, ' ');
  for (const s of ['Total spin 3,000 rpm', 'Spin axis 10.0° R', 'Backspin ≈ 2,954 rpm', 'Sidespin ≈ 521 rpm R',
    'Viewed from behind the ball · axis tilted right = ball curves right', 'Illustrative'])
    expect(t).toContain(s);
  expect(roles(container, 'surface-mark')).toHaveLength(12);
  expect(role(container, 'ball')).not.toBeNull();
  const row = within(container).getByText('Backspin ≈').closest('li')!;
  expect(row.textContent).toContain('Derived');
});

const axisEnds = (c: HTMLElement) => {
  const l = role(c, 'spin-axis')!;
  const p = [{ x: num(l, 'x1'), y: num(l, 'y1') }, { x: num(l, 'x2'), y: num(l, 'y2') }];
  p.sort((a, b) => a.x - b.x);
  return { left: p[0]!, right: p[1]! };
};

test('spin axis +10 lowers the right end; −10 reverses; 0 is level', () => {
  const plus = axisEnds(render(<SpinBallDiagram spin={3000} spinAxis={10} />).container);
  expect(plus.right.y).toBeGreaterThan(plus.left.y);
  const minus = axisEnds(render(<SpinBallDiagram spin={3000} spinAxis={-10} />).container);
  expect(minus.right.y).toBeLessThan(minus.left.y);
  const zero = axisEnds(render(<SpinBallDiagram spin={3000} spinAxis={0} />).container);
  expect(Math.abs(zero.right.y - zero.left.y)).toBeLessThanOrEqual(0.5);
});

test('axis 0: the top spin-arrow points screen-right', () => {
  const { container } = render(<SpinBallDiagram spin={3000} spinAxis={0} />);
  const arrows = roles(container, 'spin-arrow').map((a) => {
    const pts = a.getAttribute('points')!.trim().split(/\s+/).map((s) => s.split(',').map(Number) as [number, number]);
    const [tip, b1, b2] = pts as [[number, number], [number, number], [number, number]];
    return { y: (b1[1] + b2[1] + tip[1]) / 3, dx: tip[0] - (b1[0] + b2[0]) / 2 };
  });
  expect(arrows.length).toBeGreaterThan(0);
  const topArrow = arrows.reduce((a, b) => (b.y < a.y ? b : a));
  expect(topArrow.dx).toBeGreaterThan(0);
});

let frame: { id: number; cb: FrameRequestCallback }[] = [];
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); frame = []; });

test('Play rotation moves surface marks (rAF), Pause stops, label shown', () => {
  let id = 0;
  const cancelled = new Set<number>();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const f = { id: ++id, cb }; frame.push(f); return f.id;
  });
  vi.stubGlobal('cancelAnimationFrame', (i: number) => { cancelled.add(i); });
  const tick = (ts: number) => act(() => {
    const run = frame.filter((f) => !cancelled.has(f.id)); frame = [];
    run.forEach((f) => f.cb(ts));
  });
  const { container } = render(<SpinBallDiagram spin={3000} spinAxis={10} />);
  expect(SPIN_DISPLAY_SLOWDOWN).toBe(50);
  const pos = () => roles(container, 'surface-mark').map((m) => `${m.getAttribute('cx')},${m.getAttribute('cy')}`).join('|');
  const before = pos();
  expect(frame).toHaveLength(0); // paused initially
  fireEvent.click(screen.getByRole('button', { name: 'Play rotation' }));
  expect(screen.getByRole('button', { name: 'Pause rotation' })).toBeInTheDocument();
  expect(container.textContent).toContain('Rotation shown 50× slower than measured');
  tick(0); tick(100); tick(200);
  const moved = pos();
  expect(moved).not.toBe(before);
  fireEvent.click(screen.getByRole('button', { name: 'Pause rotation' }));
  expect(cancelled.size).toBeGreaterThan(0);
  tick(300); tick(400);
  expect(pos()).toBe(moved);
});

test('axis null: no axis or ring, not measured, no derived rows; both null → message', () => {
  const { container } = render(<SpinBallDiagram spin={3000} spinAxis={null} />);
  expect(role(container, 'spin-axis')).toBeNull();
  expect(role(container, 'spin-ring')).toBeNull();
  expect(role(container, 'spin-arrow')).toBeNull();
  const t = container.textContent!;
  expect(t).toContain('Spin axis · –Not measured');
  expect(t).not.toContain('Backspin');
  expect(t).not.toContain('Sidespin');
  const s = render(<SpinBallDiagram spin={null} spinAxis={10} />);
  expect(s.container.textContent).toContain('Total spin · –Not measured');
  expect(within(s.container).getByRole('button', { name: 'Play rotation' })).toBeDisabled();
  const both = render(<SpinBallDiagram spin={null} spinAxis={null} />);
  expect(both.container.textContent).toContain('Ball spin not measured for this shot');
});

const face = (o: Partial<Parameters<typeof FaceImpactDiagram>[0]> = {}) =>
  ({ category: 'driver' as const, handedness: 'right' as const, selected: { x: 0.62, y: 0.3 }, others: [{ x: -0.2, y: 0.1 }, { x: 0.4, y: -0.5 }], showOthers: true, ...o });

test('face impact: selected marker present/absent; others iff showOthers', () => {
  const a = render(<FaceImpactDiagram {...face()} />);
  expect(roles(a.container, 'selected-impact')).toHaveLength(1);
  expect(roles(a.container, 'other-impact')).toHaveLength(2);
  const b = render(<FaceImpactDiagram {...face({ selected: null, showOthers: false })} />);
  expect(roles(b.container, 'selected-impact')).toHaveLength(0);
  expect(roles(b.container, 'other-impact')).toHaveLength(0);
  expect(a.container.textContent).toContain('Grid 0.5 in');
});

test('face impact orientation: right-handed toe left, positive lateral left of centre; left-handed mirrors', () => {
  const rh = render(<FaceImpactDiagram {...face()} />).container;
  const cx = num(role(rh, 'face-center')!, 'x1');
  expect(num(role(rh, 'toe-label')!, 'x')).toBeLessThan(num(role(rh, 'heel-label')!, 'x'));
  expect(num(role(rh, 'selected-impact')!, 'cx')).toBeCloseTo(cx - 0.62 * 40, 5);
  const lh = render(<FaceImpactDiagram {...face({ handedness: 'left' })} />).container;
  expect(num(role(lh, 'toe-label')!, 'x')).toBeGreaterThan(num(role(lh, 'heel-label')!, 'x'));
  expect(num(role(lh, 'selected-impact')!, 'cx')).toBeCloseTo(num(role(lh, 'face-center')!, 'x1') + 0.62 * 40, 5);
});

test('face impact: positive y above centre; data-category; no provisional note', () => {
  const { container } = render(<FaceImpactDiagram {...face({ category: 'iron' })} />);
  const cy = num(role(container, 'face-center-h')!, 'y1');
  expect(num(role(container, 'selected-impact')!, 'cy')).toBeCloseTo(cy - 0.3 * 40, 5);
  expect(container.querySelector('svg')).toHaveAttribute('data-category', 'iron');
  expect(container.textContent!.toLowerCase()).not.toContain('provisional');
});

/** Bounding box of a path's M/L points. */
const bbox = (d: string) => {
  const pts = [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};
test.each(['driver', 'wood', 'hybrid', 'iron'] as const)('face impact %s: outline is the spec face at 40 px per inch, centred on the grid centre', (category) => {
  const { container } = render(<FaceImpactDiagram {...face({ category })} />);
  const b = bbox(role(container, 'face-outline')!.getAttribute('d')!);
  const spec = HEAD_SPECS[category];
  expect(b.maxX - b.minX).toBeCloseTo(spec.faceWidthIn * 40, 0);
  expect(Math.abs((b.minX + b.maxX) / 2 - num(role(container, 'face-center')!, 'x1'))).toBeLessThanOrEqual(0.5);
  const tall = (spec.kind === 'blade' ? spec.toeHeightIn! : spec.faceHeightIn) * 40;
  expect(Math.abs(b.maxY - b.minY - tall) / tall).toBeLessThanOrEqual(0.1);
  expect(roles(container, 'score-line')).toHaveLength(scoreLines(HEAD_SPECS[category]).length);
  expect(roles(container, 'body-silhouette')).toHaveLength(category === 'iron' ? 0 : 1);
  expect(roles(container, 'hosel')).toHaveLength(1);
});
test('face impact: left-handed mirrors the hosel to the other side', () => {
  const rh = render(<FaceImpactDiagram {...face()} />).container;
  const lh = render(<FaceImpactDiagram {...face({ handedness: 'left' })} />).container;
  expect(num(role(rh, 'hosel')!, 'x1')).toBeGreaterThan(num(role(rh, 'face-center')!, 'x1'));
  expect(num(role(lh, 'hosel')!, 'x1')).toBeLessThan(num(role(lh, 'face-center')!, 'x1'));
  expect(num(role(rh, 'hosel')!, 'x2')).toBeGreaterThan(num(role(rh, 'hosel')!, 'x1'));
  expect(num(role(lh, 'hosel')!, 'x2')).toBeLessThan(num(role(lh, 'hosel')!, 'x1'));
});

const MARKS = [
  { id: 'A', label: 'Shot A', letter: 'A', color: '#EAF0EC', x: 0.65, y: -0.02 },
  { id: 'B', label: 'Shot B', letter: 'B', color: '#C08CFF', x: -0.3, y: 0.2 },
];

test('face impact marks: one coloured, lettered dot per mark, first mark on top', () => {
  const { container } = render(<FaceImpactDiagram category="driver" handedness="right" marks={MARKS} />);
  const dots = roles(container, 'impact-mark');
  expect(dots.map((d) => d.getAttribute('data-shot-id'))).toEqual(['B', 'A']); // A drawn last, so on top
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

const label = (c: HTMLElement) => c.querySelector('svg')!.getAttribute('aria-label')!;

test("face impact: the Inspector's accessible name, with and without a strike", () => {
  expect(label(render(<FaceImpactDiagram {...face()} />).container)).toBe(
    'Driver face seen face-on, right-handed. This shot struck 0.62 in toe and 0.30 in high. Fainter dots show 2 other shots.');
  expect(label(render(<FaceImpactDiagram {...face({ selected: null, showOthers: false })} />).container)).toBe(
    'Driver face seen face-on, right-handed. No impact location measured for this shot.');
});

test('face impact: a strike beyond the drawing sits at its edge, dashed, with a note; the name keeps the true value', () => {
  const { container } = render(<FaceImpactDiagram category="driver" handedness="right" marks={[{ ...MARKS[0]!, x: 7, y: -5 }, MARKS[1]!]} />);
  const far = container.querySelector('[data-role="impact-mark"][data-shot-id="A"]')!;
  const dot = far.querySelector('circle')!;
  expect(num(dot, 'cx')).toBeGreaterThanOrEqual(9);
  expect(num(dot, 'cx')).toBeLessThanOrEqual(400 - 9);
  expect(num(dot, 'cy')).toBeGreaterThanOrEqual(9);
  expect(num(dot, 'cy')).toBeLessThanOrEqual(280 - 9);
  expect(far).toHaveAttribute('data-clamped', 'true');
  expect(container.querySelector('[data-role="impact-mark"][data-shot-id="B"]')).not.toHaveAttribute('data-clamped');
  expect(role(container, 'off-grid-note')!.textContent).toBe('Dots at the edge struck beyond the grid');
  expect(label(container)).toContain('Shot A struck 7.00 in toe and 5.00 in low.');
  expect(label(container)).toContain('Dots at the edge struck beyond the grid.');
});

test("face impact: the Inspector's own dots stay on the drawing too; no note when every strike fits", () => {
  const far = render(<FaceImpactDiagram {...face({ selected: { x: 6, y: 0 }, others: [{ x: -9, y: 4 }] })} />).container;
  expect(num(role(far, 'selected-impact')!, 'cx')).toBeLessThanOrEqual(400);
  expect(num(role(far, 'selected-impact')!, 'cx')).toBeGreaterThanOrEqual(0);
  expect(num(role(far, 'other-impact')!, 'cy')).toBeGreaterThanOrEqual(0);
  expect(role(far, 'off-grid-note')).not.toBeNull();
  expect(role(render(<FaceImpactDiagram {...face()} />).container, 'off-grid-note')).toBeNull();
});

test('face impact: strikes that are not finite numbers are left out of the drawing and of the name', () => {
  const { container } = render(<FaceImpactDiagram category="driver" handedness="right" marks={[MARKS[0]!, { ...MARKS[1]!, x: Number.NaN }]} />);
  expect(roles(container, 'impact-mark')).toHaveLength(1);
  expect(label(container)).not.toContain('Shot B');
  const sel = render(<FaceImpactDiagram {...face({ selected: { x: Number.NaN, y: 0.1 }, others: [{ x: 0.1, y: Number.NaN }, { x: 0.2, y: 0.1 }] })} />).container;
  expect(roles(sel, 'selected-impact')).toHaveLength(0);
  expect(roles(sel, 'other-impact')).toHaveLength(1);
  expect(label(sel)).toBe('Driver face seen face-on, right-handed. No impact location measured for this shot. Fainter dots show 1 other shot.');
});
