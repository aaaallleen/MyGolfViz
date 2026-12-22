import { describe, expect, test } from 'vitest';
import { dependencyOf } from '@fsa/analytics';
import { notableOf, PROBLEM_IDS, problemOf, PROBLEMS } from './problems';

describe('the five problems', () => {
  test('in order: Direction, Compression, Trajectory, Distance, Geometry', () => {
    expect(PROBLEM_IDS).toEqual(['direction', 'compression', 'trajectory', 'distance', 'geometry']);
    expect(PROBLEMS.map((p) => p.label)).toEqual(['Direction', 'Compression', 'Trajectory', 'Distance', 'Geometry']);
  });

  test('inputs across and outcomes down, as the design table has them', () => {
    const shape = Object.fromEntries(PROBLEMS.map((p) => [p.id, { inputs: p.inputs, outcomes: p.outcomes }]));
    expect(shape).toEqual({
      direction: { inputs: ['ftt', 'ftp', 'clubPath', 'impactLateral', 'spinLoft'], outcomes: ['launchH', 'spinAxis', 'curve', 'lateral'] },
      compression: { inputs: ['dynamicLoft', 'spinLoft', 'aoa', 'impactVertical', 'impactLateral', 'lowPoint'], outcomes: ['smash', 'launchV'] },
      trajectory: { inputs: ['spinLoft', 'impactVertical', 'ballSpeed', 'launchV', 'spin'], outcomes: ['spin', 'height', 'descentV', 'flightTime'] },
      distance: { inputs: ['clubSpeed', 'ballSpeed', 'smash', 'launchV', 'spin', 'descentV'], outcomes: ['carry', 'total', 'roll'] },
      geometry: { inputs: ['swingH', 'swingV', 'aoa', 'lowPoint'], outcomes: ['clubPath', 'dynamicLoft'] },
    });
  });

  test('the key relationships are exactly the primary pairs', () => {
    const keys = Object.fromEntries(PROBLEMS.map((p) => [p.id, p.pairs.filter((q) => q.key).map((q) => `${q.input}>${q.outcome}`)]));
    expect(keys).toEqual({
      direction: ['ftt>launchH', 'ftp>spinAxis', 'impactLateral>spinAxis'],
      compression: ['spinLoft>smash', 'impactVertical>smash', 'impactLateral>smash', 'dynamicLoft>launchV'],
      trajectory: ['spinLoft>spin', 'impactVertical>spin', 'spin>height', 'launchV>height'],
      distance: ['ballSpeed>carry', 'launchV>carry', 'spin>carry', 'descentV>roll'],
      geometry: ['swingH>clubPath', 'aoa>clubPath', 'lowPoint>dynamicLoft'],
    });
  });

  test('every notable pair is a cell of its own matrix, listed once', () => {
    for (const p of PROBLEMS) {
      for (const q of p.pairs) {
        expect(p.inputs).toContain(q.input);
        expect(p.outcomes).toContain(q.outcome);
      }
      const names = p.pairs.map((q) => `${q.input}>${q.outcome}`);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test('no cell is a dependent pair', () => {
    for (const p of PROBLEMS) {
      for (const input of p.inputs) {
        for (const outcome of p.outcomes) expect(dependencyOf(input, outcome), `${p.id}: ${input} / ${outcome}`).toBeNull();
      }
    }
  });

  test('the only measurement on both sides is spin, in Trajectory', () => {
    const both = PROBLEMS.flatMap((p) => p.inputs.filter((k) => p.outcomes.includes(k)).map((k) => `${p.id}:${k}`));
    expect(both).toEqual(['trajectory:spin']);
  });

  test('questions and notes', () => {
    expect(PROBLEMS.map((p) => p.question)).toEqual([
      'Where the ball starts and how it curves',
      'How well the strike transfers energy',
      'Why the ball climbs, balloons or drops',
      'What turns speed into carry and roll',
      'How the club is delivered',
    ]);
    expect(problemOf('direction').note).toBe('Face to path and lateral impact move spin axis together; each cell shows one at a time.');
    expect(problemOf('compression').note).toBeNull();
    expect(problemOf('trajectory').note).toBeNull();
    expect(problemOf('distance').note).toBe("Carry doesn't follow spin or launch in a straight line (there's a best amount), so read the scatter, not just r.");
    expect(problemOf('geometry').note).toBe('Some of these are geometrically linked, so a strong r is partly expected.');
  });

  test('notableOf finds a pair and its purpose, or nothing', () => {
    expect(notableOf(problemOf('direction'), 'ftp', 'spinAxis')).toEqual({ input: 'ftp', outcome: 'spinAxis', key: true, purpose: 'Slice/draw diagnosis' });
    expect(notableOf(problemOf('direction'), 'ftp', 'curve')).toEqual({ input: 'ftp', outcome: 'curve', key: false, purpose: 'Severity of curvature' });
    expect(notableOf(problemOf('geometry'), 'lowPoint', 'dynamicLoft')).toEqual({ input: 'lowPoint', outcome: 'dynamicLoft', key: true, purpose: null });
    expect(notableOf(problemOf('direction'), 'ftt', 'spinAxis')).toBeNull();
  });
});
