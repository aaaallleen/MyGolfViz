import type { MeasurementKey } from '@fsa/domain';

/** The golf problems the Matrix view is organised around. */
export type ProblemId = 'direction' | 'compression' | 'trajectory' | 'distance' | 'geometry';

/** A pair worth a look: `key` pairs are the ones to read first; `purpose` says what the pair diagnoses. */
export interface NotablePair { input: MeasurementKey; outcome: MeasurementKey; key: boolean; purpose: string | null }

/** One problem's matrix: inputs (what the player delivers) across the top, outcomes (what the ball does) down the side. */
export interface Problem {
  id: ProblemId;
  label: string;
  question: string;
  inputs: readonly MeasurementKey[];
  outcomes: readonly MeasurementKey[];
  pairs: readonly NotablePair[];
  /** What a single r can't show here; null when nothing needs saying. */
  note: string | null;
}

const key = (input: MeasurementKey, outcome: MeasurementKey, purpose: string | null): NotablePair => ({ input, outcome, key: true, purpose });
const pair = (input: MeasurementKey, outcome: MeasurementKey, purpose: string): NotablePair => ({ input, outcome, key: false, purpose });

export const PROBLEMS: readonly Problem[] = [
  {
    id: 'direction',
    label: 'Direction',
    question: 'Where the ball starts and how it curves',
    inputs: ['ftt', 'ftp', 'clubPath', 'impactLateral', 'spinLoft'],
    outcomes: ['launchH', 'spinAxis', 'curve', 'lateral'],
    pairs: [
      key('ftt', 'launchH', 'Starting direction'),
      key('ftp', 'spinAxis', 'Slice/draw diagnosis'),
      key('impactLateral', 'spinAxis', 'Horizontal gear effect'),
      pair('ftp', 'curve', 'Severity of curvature'),
      pair('spinLoft', 'spinAxis', 'Sensitivity to face to path'),
      pair('ftt', 'lateral', 'Overall directional miss'),
    ],
    note: 'Face to path and lateral impact move spin axis together; each cell shows one at a time.',
  },
  {
    id: 'compression',
    label: 'Compression',
    question: 'How well the strike transfers energy',
    inputs: ['dynamicLoft', 'spinLoft', 'aoa', 'impactVertical', 'impactLateral', 'lowPoint'],
    outcomes: ['smash', 'launchV'],
    pairs: [
      key('spinLoft', 'smash', 'Energy transfer'),
      key('impactVertical', 'smash', 'Strike quality'),
      key('impactLateral', 'smash', 'Centered contact'),
      key('dynamicLoft', 'launchV', 'Excessive launch'),
      pair('dynamicLoft', 'smash', 'Compression'),
      pair('aoa', 'smash', 'Impact delivery'),
      pair('lowPoint', 'smash', 'Ground-contact consistency'),
    ],
    note: null,
  },
  {
    id: 'trajectory',
    label: 'Trajectory',
    question: 'Why the ball climbs, balloons or drops',
    inputs: ['spinLoft', 'impactVertical', 'ballSpeed', 'launchV', 'spin'],
    outcomes: ['spin', 'height', 'descentV', 'flightTime'],
    pairs: [
      key('spinLoft', 'spin', 'Spin generation'),
      key('impactVertical', 'spin', 'Vertical gear effect'),
      key('spin', 'height', 'Spin-induced climbing'),
      key('launchV', 'height', 'Launch-induced height'),
      pair('ballSpeed', 'spin', 'Speed-dependent spin'),
      pair('spin', 'descentV', 'Stopping power'),
      pair('launchV', 'descentV', 'Trajectory control'),
    ],
    note: null,
  },
  {
    id: 'distance',
    label: 'Distance',
    question: 'What turns speed into carry and roll',
    inputs: ['clubSpeed', 'ballSpeed', 'smash', 'launchV', 'spin', 'descentV'],
    outcomes: ['carry', 'total', 'roll'],
    pairs: [
      key('ballSpeed', 'carry', 'Distance potential'),
      key('launchV', 'carry', 'Launch optimization'),
      key('spin', 'carry', 'Spin optimization'),
      key('descentV', 'roll', 'Ground performance'),
      pair('smash', 'carry', 'Strike efficiency'),
    ],
    note: "Carry doesn't follow spin or launch in a straight line (there's a best amount), so read the scatter, not just r.",
  },
  {
    id: 'geometry',
    label: 'Geometry',
    question: 'How the club is delivered',
    inputs: ['swingH', 'swingV', 'aoa', 'lowPoint'],
    outcomes: ['clubPath', 'dynamicLoft'],
    pairs: [
      key('swingH', 'clubPath', 'Swing direction'),
      key('aoa', 'clubPath', 'Impact geometry'),
      key('lowPoint', 'dynamicLoft', null),
      pair('swingV', 'clubPath', 'Swing inclination'),
      pair('aoa', 'dynamicLoft', 'Delivery consistency'),
    ],
    note: 'Some of these are geometrically linked, so a strong r is partly expected.',
  },
];

export const PROBLEM_IDS: readonly ProblemId[] = PROBLEMS.map((p) => p.id);

export function problemOf(id: ProblemId): Problem {
  return PROBLEMS.find((p) => p.id === id)!;
}

export function notableOf(problem: Problem, input: MeasurementKey, outcome: MeasurementKey): NotablePair | null {
  return problem.pairs.find((p) => p.input === input && p.outcome === outcome) ?? null;
}
