import { expect, test } from 'vitest';
import { CLUB_SERIES } from './clubSeries';
import { DIVERGING_STOPS, metricScale, rColor, SEQUENTIAL_STOPS, sessionColor } from './scatterColors';
import { INK, SURFACE } from './theme';

const lower = (s: string) => s.toLowerCase();

test('a sequential scale runs from the first stop at the minimum to the last at the maximum', () => {
  const s = metricScale([2000, 2600, 3100], false)!;
  expect(s.kind).toBe('sequential');
  expect([s.lo, s.hi]).toEqual([2000, 3100]);
  expect(s.stops).toBe(SEQUENTIAL_STOPS);
  expect(lower(s.color(2000))).toBe(lower(SEQUENTIAL_STOPS[0]!));
  expect(lower(s.color(3100))).toBe(lower(SEQUENTIAL_STOPS[SEQUENTIAL_STOPS.length - 1]!));
});

test('a diverging scale is symmetric around 0, with the neutral middle stop at 0', () => {
  const s = metricScale([-0.4, 0.1, 0.8], true)!;
  expect(s.kind).toBe('diverging');
  expect([s.lo, s.hi]).toEqual([-0.8, 0.8]);
  expect(DIVERGING_STOPS.length % 2).toBe(1);
  expect(lower(s.color(0))).toBe(lower(DIVERGING_STOPS[(DIVERGING_STOPS.length - 1) / 2]!));
  expect(lower(s.color(0.8))).toBe(lower(DIVERGING_STOPS[DIVERGING_STOPS.length - 1]!));
  expect(lower(s.color(-0.8))).toBe(lower(DIVERGING_STOPS[0]!));
});

test('values outside the domain clamp to the end stops', () => {
  const s = metricScale([1, 2], false)!;
  expect(lower(s.color(-5))).toBe(lower(SEQUENTIAL_STOPS[0]!));
  expect(lower(s.color(9))).toBe(lower(SEQUENTIAL_STOPS[SEQUENTIAL_STOPS.length - 1]!));
});

test('when every value is the same, every dot gets the middle colour', () => {
  const seq = metricScale([5, 5, 5], false)!;
  const halfway = metricScale([0, 10], false)!.color(5);
  expect(seq.color(5)).toBe(halfway);
  const div = metricScale([0, 0], true)!;
  expect(lower(div.color(0))).toBe(lower(DIVERGING_STOPS[(DIVERGING_STOPS.length - 1) / 2]!));
});

test('no values, no scale', () => {
  expect(metricScale([], false)).toBeNull();
  expect(metricScale([], true)).toBeNull();
});

test('session colours follow the categorical club palette in order', () => {
  expect(sessionColor(0)).toBe(CLUB_SERIES[0]);
  expect(sessionColor(1)).toBe(CLUB_SERIES[1]);
  expect(sessionColor(8)).toBe(sessionColor(0));
});

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const lum = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const distance = (a: string, b: string) => { const p = rgbOf(a), q = rgbOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

test('rColor: r = 0 is the plot surface', () => {
  expect(lower(rColor(0))).toBe(lower(SURFACE));
});

test('rColor: negative r leans blue, positive r leans red', () => {
  const [nr, , nb] = rgbOf(rColor(-0.8));
  const [pr, , pb] = rgbOf(rColor(0.8));
  expect(nb).toBeGreaterThan(nr);
  expect(pr).toBeGreaterThan(pb);
});

test('rColor: a stronger r stands further from the surface, and anything past ±1 is ±1', () => {
  expect(distance(rColor(0.9), SURFACE)).toBeGreaterThan(distance(rColor(0.4), SURFACE));
  expect(distance(rColor(-0.9), SURFACE)).toBeGreaterThan(distance(rColor(-0.4), SURFACE));
  expect(rColor(1.5)).toBe(rColor(1));
  expect(rColor(-1.5)).toBe(rColor(-1));
});

test('rColor: ink text keeps 4.5:1 on the strongest cells', () => {
  expect(contrast(INK, rColor(1))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(INK, rColor(-1))).toBeGreaterThanOrEqual(4.5);
});
