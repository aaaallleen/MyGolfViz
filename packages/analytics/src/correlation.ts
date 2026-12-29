import type { MeasurementKey } from '@fsa/domain';
import { FEW_SHOTS } from './progression';

/** Fewest shots with both values for an r or a trend line: two points always fit a line exactly. */
export const MIN_PAIRS = 3;

/**
 * A measurement as a number, or null when it is absent, null, non-finite or not a number. The API types
 * measurements loosely, so this is the one check; a missing value is never read as 0.
 */
export function finiteValue(m: object, key: MeasurementKey): number | null {
  const v = (m as Record<string, unknown>)[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export interface Pair { id: string; x: number; y: number }

/** Shots with both values, in input order. */
export function pairsOf(shots: readonly { id: string; m: object }[], x: MeasurementKey, y: MeasurementKey): Pair[] {
  const out: Pair[] = [];
  for (const s of shots) {
    const vx = finiteValue(s.m, x);
    const vy = finiteValue(s.m, y);
    if (vx !== null && vy !== null) out.push({ id: s.id, x: vx, y: vy });
  }
  return out;
}

export interface Correlation {
  n: number;
  /** Pearson r; null below MIN_PAIRS or when either axis has no spread. */
  r: number | null;
  /** Least-squares line y = slope·x + intercept; null when r is. */
  slope: number | null;
  intercept: number | null;
  few: boolean;
}

export function correlate(pairs: readonly { x: number; y: number }[]): Correlation {
  const n = pairs.length;
  const none: Correlation = { n, r: null, slope: null, intercept: null, few: n < FEW_SHOTS };
  if (n < MIN_PAIRS) return none;
  // Spread is decided exactly: identical decimals (0.1, 0.1, 0.1) have an inexact float mean, which would leave
  // a tiny positive sum of squares and a meaningless r.
  let xlo = Infinity, xhi = -Infinity, ylo = Infinity, yhi = -Infinity;
  for (const p of pairs) {
    xlo = Math.min(xlo, p.x); xhi = Math.max(xhi, p.x);
    ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y);
  }
  if (xlo === xhi || ylo === yhi) return none;
  let mx = 0, my = 0;
  for (const p of pairs) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pairs) {
    const dx = p.x - mx, dy = p.y - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  if (!(sxx > 0) || !(syy > 0)) return none;
  const slope = sxy / sxx;
  return { ...none, r: Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))), slope, intercept: my - slope * mx };
}

export type Strength = 'strong' | 'moderate' | 'weak' | 'none';

export function strength(r: number): Strength {
  const a = Math.abs(r);
  return a >= 0.7 ? 'strong' : a >= 0.4 ? 'moderate' : a >= 0.2 ? 'weak' : 'none';
}

export interface MovesWithRow { key: MeasurementKey; n: number; r: number; few: boolean }

/**
 * Each candidate's r against `y` over the shots that have both, strongest |r| first (ties keep the
 * candidates' order). Leaves out `y` itself and candidates with no r (too few shots or no spread).
 */
export function movesWith(
  shots: readonly { id: string; m: object }[], y: MeasurementKey, candidates: readonly MeasurementKey[],
): MovesWithRow[] {
  const rows: MovesWithRow[] = [];
  for (const key of candidates) {
    if (key === y) continue;
    const c = correlate(pairsOf(shots, key, y));
    if (c.r !== null) rows.push({ key, n: c.n, r: c.r, few: c.few });
  }
  // Array.prototype.sort is stable, so ties keep the candidates' order.
  return rows.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
}

/** Ranks from 1, in input order; tied values share the mean of the ranks they span. */
function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const out = new Array<number>(values.length);
  for (let lo = 0; lo < order.length;) {
    let hi = lo;
    while (hi + 1 < order.length && order[hi + 1]!.v === order[lo]!.v) hi++;
    const mean = (lo + hi) / 2 + 1;
    for (let k = lo; k <= hi; k++) out[order[k]!.i] = mean;
    lo = hi + 1;
  }
  return out;
}

/**
 * Spearman ρ: Pearson r on the ranks, so a relationship that always rises (or always falls) scores ±1 even when
 * it curves. Null under MIN_PAIRS or when either side has a single value.
 */
export function spearman(pairs: readonly { x: number; y: number }[]): number | null {
  const rx = ranks(pairs.map((p) => p.x));
  const ry = ranks(pairs.map((p) => p.y));
  return correlate(rx.map((x, i) => ({ x, y: ry[i]! }))).r;
}

/** One cell of a problem matrix: `input` on X, `outcome` on Y. */
export interface MatrixCell { input: MeasurementKey; outcome: MeasurementKey; n: number; r: number | null; rho: number | null; few: boolean }

/** Every input against every outcome, outcome by outcome; a pair no shot has keeps its cell, with n 0. */
export function correlationMatrix(
  shots: readonly { id: string; m: object }[], inputs: readonly MeasurementKey[], outcomes: readonly MeasurementKey[],
): MatrixCell[] {
  const cells: MatrixCell[] = [];
  for (const outcome of outcomes) {
    for (const input of inputs) {
      const pairs = pairsOf(shots, input, outcome);
      const c = correlate(pairs);
      cells.push({ input, outcome, n: c.n, r: c.r, rho: c.r === null ? null : spearman(pairs), few: c.few });
    }
  }
  return cells;
}

/** Two measurements expected to move together because one is computed from, or physically tied to, the other. */
export interface Dependency { a: MeasurementKey; b: MeasurementKey; reason: string }

const FACE_TO_PATH = 'the launch monitor computes face to path as face to target − club path';
const SMASH = 'the launch monitor computes smash factor as ball speed ÷ club speed';
const TOTAL = 'total is carry + roll';

/** The dependent pairs. Ball speed and club speed, or face to target and club path, are both measured: not here. */
export const DEPENDENT_PAIRS: readonly Dependency[] = [
  { a: 'carry', b: 'total', reason: TOTAL },
  { a: 'roll', b: 'total', reason: TOTAL },
  { a: 'ftp', b: 'ftt', reason: FACE_TO_PATH },
  { a: 'ftp', b: 'clubPath', reason: FACE_TO_PATH },
  { a: 'smash', b: 'ballSpeed', reason: SMASH },
  { a: 'smash', b: 'clubSpeed', reason: SMASH },
  { a: 'aoa', b: 'lowPoint', reason: 'a strong geometric link: the low point largely sets the attack angle' },
  { a: 'dynamicLoft', b: 'spinLoft', reason: 'partly derived: spin loft is roughly dynamic loft − attack angle' },
  { a: 'flightTime', b: 'height', reason: 'a strong physical link: higher shots stay in the air longer' },
  { a: 'curve', b: 'lateral', reason: 'overlapping outcomes: curve is part of the lateral miss' },
];

/** Why two measurements move together by construction, either way round; null when they don't. */
export function dependencyOf(a: MeasurementKey, b: MeasurementKey): string | null {
  return DEPENDENT_PAIRS.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a))?.reason ?? null;
}
