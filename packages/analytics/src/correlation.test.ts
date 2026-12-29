import { describe, expect, test } from 'vitest';
import {
  correlate, correlationMatrix, DEPENDENT_PAIRS, dependencyOf, finiteValue, MIN_PAIRS, movesWith, pairsOf,
  spearman, strength,
} from './correlation';

const pairs = (xs: number[], ys: number[]) => xs.map((x, i) => ({ x, y: ys[i]! }));

describe('finiteValue', () => {
  test('a missing, null, non-finite or non-number value is missing, never 0', () => {
    expect(finiteValue({}, 'carry')).toBeNull();
    expect(finiteValue({ carry: null }, 'carry')).toBeNull();
    expect(finiteValue({ carry: Number.NaN }, 'carry')).toBeNull();
    expect(finiteValue({ carry: Number.POSITIVE_INFINITY }, 'carry')).toBeNull();
    expect(finiteValue({ carry: '3' }, 'carry')).toBeNull();
  });

  test('a finite number is kept, including 0', () => {
    expect(finiteValue({ carry: 0 }, 'carry')).toBe(0);
    expect(finiteValue({ ftp: -2.5 }, 'ftp')).toBe(-2.5);
  });
});

describe('pairsOf', () => {
  test('keeps only shots with both values, in input order', () => {
    const shots = [
      { id: 'a', m: { ftp: 1, spinAxis: 2 } },
      { id: 'b', m: { ftp: 1 } },
      { id: 'c', m: { spinAxis: 3 } },
      { id: 'd', m: { ftp: 0, spinAxis: 0 } },
    ];
    expect(pairsOf(shots, 'ftp', 'spinAxis')).toEqual([{ id: 'a', x: 1, y: 2 }, { id: 'd', x: 0, y: 0 }]);
  });
});

describe('correlate', () => {
  test('an exact rising line', () => {
    const c = correlate(pairs([1, 2, 3], [3, 5, 7]));
    expect(c.n).toBe(3);
    expect(c.r).toBeCloseTo(1, 10);
    expect(c.slope).toBeCloseTo(2, 10);
    expect(c.intercept).toBeCloseTo(1, 10);
    expect(c.few).toBe(true);
  });

  test('an exact falling line', () => {
    const c = correlate(pairs([1, 2, 3], [5, 3, 1]));
    expect(c.r).toBeCloseTo(-1, 10);
    expect(c.slope).toBeCloseTo(-2, 10);
  });

  test('a known r, slope and intercept', () => {
    const c = correlate(pairs([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]));
    expect(c.r).toBeCloseTo(0.7746, 4);
    expect(c.slope).toBeCloseTo(0.6, 10);
    expect(c.intercept).toBeCloseTo(2.2, 10);
    expect(c.few).toBe(false);
  });

  test(`fewer than ${MIN_PAIRS} pairs give no r and no line`, () => {
    expect(correlate(pairs([1, 2], [3, 4]))).toEqual({ n: 2, r: null, slope: null, intercept: null, few: true });
    expect(correlate([])).toEqual({ n: 0, r: null, slope: null, intercept: null, few: true });
  });

  test('no spread on either axis gives no r and no line', () => {
    expect(correlate(pairs([2, 2, 2], [1, 2, 3]))).toMatchObject({ n: 3, r: null, slope: null, intercept: null });
    expect(correlate(pairs([1, 2, 3], [4, 4, 4]))).toMatchObject({ n: 3, r: null, slope: null, intercept: null });
  });

  test('identical decimal values are no spread, though their float mean is inexact', () => {
    expect(correlate(pairs([0.1, 0.1, 0.1], [1, 2, 3]))).toMatchObject({ r: null, slope: null, intercept: null });
    expect(correlate(pairs([2.3, 2.3, 2.3, 2.3], [1, 2, 3, 5]))).toMatchObject({ r: null, slope: null });
    expect(correlate(pairs([1, 2, 3], [0.7, 0.7, 0.7]))).toMatchObject({ r: null, slope: null });
  });

  test('few shots below 5', () => {
    expect(correlate(pairs([1, 2, 3, 4], [1, 3, 2, 4])).few).toBe(true);
    expect(correlate(pairs([1, 2, 3, 4, 5], [1, 3, 2, 4, 5])).few).toBe(false);
  });
});

describe('strength', () => {
  test('thresholds on |r|', () => {
    expect(strength(0.7)).toBe('strong');
    expect(strength(0.69)).toBe('moderate');
    expect(strength(-0.4)).toBe('moderate');
    expect(strength(0.2)).toBe('weak');
    expect(strength(0.19)).toBe('none');
    expect(strength(-0.95)).toBe('strong');
  });
});

describe('movesWith', () => {
  const shots = [
    { ftp: 1, spinAxis: 2, clubSpeed: 100, altitude: 50, ftt: 1 },
    { ftp: 2, spinAxis: 4, clubSpeed: 104, altitude: 50, ftt: 3 },
    { ftp: 3, spinAxis: 6, clubSpeed: 99, altitude: 50 },
    { ftp: 4, spinAxis: 8, clubSpeed: 106, altitude: 50 },
    { ftp: 5, spinAxis: 10, clubSpeed: 103, altitude: 50 },
    { ftp: 6, spinAxis: 12, clubSpeed: 108, altitude: 50 },
  ].map((m, i) => ({ id: `s${i}`, m }));

  test('leaves out Y, metrics with no spread and metrics on fewer than 3 shots; strongest first', () => {
    const rows = movesWith(shots, 'spinAxis', ['clubSpeed', 'ftp', 'spinAxis', 'altitude', 'ftt']);
    expect(rows.map((r) => r.key)).toEqual(['ftp', 'clubSpeed']);
    expect(rows[0]).toMatchObject({ key: 'ftp', n: 6, few: false });
    expect(rows[0]!.r).toBeCloseTo(1, 10);
    expect(rows[1]!.n).toBe(6);
    expect(Math.abs(rows[1]!.r)).toBeLessThan(1);
  });

  test('a metric with the same decimal value on every shot is left out', () => {
    const flat = shots.map((s) => ({ id: s.id, m: { ...s.m, impactLateral: 0.1 } }));
    expect(movesWith(flat, 'spinAxis', ['impactLateral', 'ftp']).map((r) => r.key)).toEqual(['ftp']);
  });

  test('ties keep the candidates order', () => {
    const twin = shots.map((s) => ({ id: s.id, m: { ...s.m, ftt: s.m.ftp } }));
    expect(movesWith(twin, 'spinAxis', ['ftt', 'ftp']).map((r) => r.key)).toEqual(['ftt', 'ftp']);
    expect(movesWith(twin, 'spinAxis', ['ftp', 'ftt']).map((r) => r.key)).toEqual(['ftp', 'ftt']);
  });
});

describe('dependencyOf', () => {
  test('each dependent pair, either way round, gives its reason', () => {
    const cases: [string, string, string][] = [
      ['carry', 'total', 'total is carry + roll'],
      ['roll', 'total', 'total is carry + roll'],
      ['ftp', 'ftt', 'the launch monitor computes face to path as face to target − club path'],
      ['ftp', 'clubPath', 'the launch monitor computes face to path as face to target − club path'],
      ['smash', 'ballSpeed', 'the launch monitor computes smash factor as ball speed ÷ club speed'],
      ['smash', 'clubSpeed', 'the launch monitor computes smash factor as ball speed ÷ club speed'],
      ['aoa', 'lowPoint', 'a strong geometric link: the low point largely sets the attack angle'],
      ['dynamicLoft', 'spinLoft', 'partly derived: spin loft is roughly dynamic loft − attack angle'],
      ['flightTime', 'height', 'a strong physical link: higher shots stay in the air longer'],
      ['curve', 'lateral', 'overlapping outcomes: curve is part of the lateral miss'],
    ];
    for (const [a, b, reason] of cases) {
      expect(dependencyOf(a as never, b as never)).toBe(reason);
      expect(dependencyOf(b as never, a as never)).toBe(reason);
    }
    expect(DEPENDENT_PAIRS).toHaveLength(10);
  });

  test('measured pairs, unrelated pairs and a measurement with itself are not dependent', () => {
    // Ball speed and club speed are both measured; so are face to target and club path.
    expect(dependencyOf('ballSpeed', 'clubSpeed')).toBeNull();
    expect(dependencyOf('ftt', 'clubPath')).toBeNull();
    expect(dependencyOf('ftp', 'spinAxis')).toBeNull();
    expect(dependencyOf('ftp', 'ftp')).toBeNull();
  });
});

describe('spearman', () => {
  test('a curved but always-rising relationship is exactly 1, where r is not', () => {
    const p = pairs([1, 2, 3, 4, 5], [1, 8, 27, 64, 125]);
    expect(spearman(p)).toBe(1);
    expect(correlate(p).r!).toBeLessThan(1);
  });

  test('always falling is −1', () => {
    expect(spearman(pairs([1, 2, 3, 4], [9, 7, 3, 1]))).toBe(-1);
  });

  test('tied values share the mean of their ranks', () => {
    // Ranks of x: 1, 2.5, 2.5, 4.
    expect(spearman(pairs([1, 2, 2, 3], [1, 2, 3, 4]))).toBeCloseTo(3 / Math.sqrt(10), 10);
  });

  test('under 3 pairs, or one side with a single value, has no ρ', () => {
    expect(spearman(pairs([1, 2], [3, 4]))).toBeNull();
    expect(spearman(pairs([0.1, 0.1, 0.1], [1, 2, 3]))).toBeNull();
    expect(spearman(pairs([1, 2, 3], [5, 5, 5]))).toBeNull();
  });
});

describe('correlationMatrix', () => {
  const shots = [
    { id: 'a', m: { ftp: 1, impactLateral: 0.2, spinAxis: 2, curve: 3, carry: 230 } },
    { id: 'b', m: { ftp: 2, impactLateral: -0.1, spinAxis: 4.5, curve: 7, carry: 228 } },
    { id: 'c', m: { ftp: 3, spinAxis: 5.5, curve: 9, carry: 225 } },
    { id: 'd', m: { ftp: 4, impactLateral: 0.3, spinAxis: 8, curve: 13, carry: 221 } },
    { id: 'e', m: { ftp: 5, spinAxis: 9, curve: 14, carry: 219 } },
  ];

  test('one cell per input and outcome, outcome by outcome', () => {
    const cells = correlationMatrix(shots, ['ftp', 'impactLateral'], ['spinAxis', 'curve', 'launchH']);
    expect(cells.map((c) => `${c.input}/${c.outcome}`)).toEqual([
      'ftp/spinAxis', 'impactLateral/spinAxis',
      'ftp/curve', 'impactLateral/curve',
      'ftp/launchH', 'impactLateral/launchH',
    ]);
  });

  test("each cell's r, ρ and n are the pair's own, input on x", () => {
    const cells = correlationMatrix(shots, ['ftp', 'impactLateral'], ['spinAxis', 'curve', 'launchH']);
    const cell = (input: string, outcome: string) => cells.find((c) => c.input === input && c.outcome === outcome)!;
    const p = pairsOf(shots, 'ftp', 'spinAxis');
    expect(cell('ftp', 'spinAxis')).toEqual({ input: 'ftp', outcome: 'spinAxis', n: 5, r: correlate(p).r, rho: spearman(p), few: false });
    const q = pairsOf(shots, 'impactLateral', 'curve');
    expect(cell('impactLateral', 'curve')).toMatchObject({ n: 3, r: correlate(q).r, rho: spearman(q), few: true });
    // Launch H is on no shot: the cell stays, with nothing in it.
    expect(cell('ftp', 'launchH')).toEqual({ input: 'ftp', outcome: 'launchH', n: 0, r: null, rho: null, few: true });
  });
});
