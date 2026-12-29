import { CLUB_SERIES } from './clubSeries';
import { SURFACE } from './theme';

/**
 * Magnitude on the dark plot surface: one blue hue, dark (low) to light (high). The dark end still clears
 * 2.7:1 on SURFACE, so a low value's dot stays visible (data-viz reference ramp, steps 550 → 100).
 */
export const SEQUENTIAL_STOPS: readonly string[] = ['#1C5CAB', '#3987E5', '#86B6EF', '#CDE2FB'];

/**
 * Polarity: blue for negative (left, heel, down, behind), red for positive (right, toe, up, ahead), a neutral
 * grey at 0. Both poles sit at a similar lightness (6.1:1 and 5.6:1 on SURFACE); the grey recedes but stays
 * visible (3.1:1).
 */
export const DIVERGING_STOPS: readonly string[] = ['#5598E7', '#5F6662', '#E66767'];

export interface MetricScale {
  kind: 'sequential' | 'diverging';
  lo: number;
  hi: number;
  stops: readonly string[];
  color(v: number): string;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0');

/** The colour at t ∈ [0, 1] along the stops, interpolated in RGB. */
function along(stops: readonly string[], t: number): string {
  const clamped = Math.min(1, Math.max(0, t));
  const pos = clamped * (stops.length - 1);
  const i = Math.min(Math.floor(pos), stops.length - 2);
  const f = pos - i;
  if (f === 0) return stops[i]!;
  if (f === 1) return stops[i + 1]!;
  const a = rgb(stops[i]!), b = rgb(stops[i + 1]!);
  return `#${a.map((v, k) => hex2(v + (b[k]! - v) * f)).join('').toUpperCase()}`;
}

/**
 * A colour scale for one measurement's values. Signed measurements get a diverging scale symmetric around 0;
 * the rest run from the smallest value to the largest. With no spread every value takes the middle colour.
 * Null when there are no values.
 */
export function metricScale(values: readonly number[], signed: boolean): MetricScale | null {
  if (values.length === 0) return null;
  let min = Infinity, max = -Infinity;
  for (const v of values) { min = Math.min(min, v); max = Math.max(max, v); }
  if (signed) {
    const ext = Math.max(Math.abs(min), Math.abs(max));
    const stops = DIVERGING_STOPS;
    return { kind: 'diverging', lo: -ext + 0, hi: ext, stops, color: (v) => along(stops, ext > 0 ? (v + ext) / (2 * ext) : 0.5) };
  }
  const stops = SEQUENTIAL_STOPS;
  return { kind: 'sequential', lo: min, hi: max, stops, color: (v) => along(stops, max > min ? (v - min) / (max - min) : 0.5) };
}

/** One colour per session, by its place in the shown sessions; the club palette's order, repeating after eight. */
export function sessionColor(index: number): string {
  return CLUB_SERIES[((index % CLUB_SERIES.length) + CLUB_SERIES.length) % CLUB_SERIES.length]!;
}

/** How far a correlation grid cell goes from the surface toward its pole at |r| = 1: ink text keeps 4.5:1 on it. */
export const R_COLOR_CAP = 0.65;

/**
 * A correlation grid cell's colour: blue for negative r, red for positive, fading into the plot surface as r
 * nears 0, so weak pairs recede and strong ones stand out.
 */
export function rColor(r: number): string {
  const a = Math.min(1, Math.abs(r)) * R_COLOR_CAP;
  if (a === 0) return SURFACE;
  const pole = rgb(r < 0 ? DIVERGING_STOPS[0]! : DIVERGING_STOPS[2]!);
  const base = rgb(SURFACE);
  return `#${pole.map((v, k) => hex2(base[k]! + (v - base[k]!) * a)).join('').toUpperCase()}`;
}
