import { beforeEach, describe, expect, test } from 'vitest';
import type { LibraryShot, SessionRow } from '../api';
import {
  DEFAULT_VIEW, defaultClub, exploreClub, forgetView, LIST_SECTIONS, mostUsedClub, parseView, PRESETS, presetOf, rememberedView, rememberView,
  brushPicked, toExploreShot, toScope, togglePicked, viewSearch, withScope, type ExploreView,
} from './exploreView';
import { exploreSessionLink } from '../../exploreLink';

const row = (id: string, clubs: [string, number][]): SessionRow =>
  ({ id, name: id, date: '2026-01-01', createdAt: `2026-01-01T00:00:0${id.length}Z`, clubs: clubs.map(([club, count]) => ({ club, count })) }) as unknown as SessionRow;
const params = (s: string) => new URLSearchParams(s);

describe('parseView', () => {
  test('no params: the default view', () => {
    expect(parseView(params(''))).toEqual(DEFAULT_VIEW);
    expect(DEFAULT_VIEW).toEqual({ club: null, last: 6, picked: null, shots: 'all', x: 'ftp', y: 'spinAxis', color: 'none', show: 'plot', problem: 'direction' });
  });

  test('a full set of params', () => {
    expect(parseView(params('club=7+Iron&last=all&sessions=s1,s2&shots=stock&x=impactLateral&y=spin&color=session&show=matrix&problem=distance'))).toEqual({
      club: '7 Iron', last: 'all', picked: ['s1', 's2'], shots: 'stock', x: 'impactLateral', y: 'spin', color: 'session', show: 'matrix',
      problem: 'distance',
    });
    expect(parseView(params('color=impactLateral')).color).toBe('impactLateral');
  });

  test('invalid values fall back field by field', () => {
    expect(parseView(params('club=Driver&last=7&shots=some&x=nope&y=carry&color=nope&sessions=&show=table&problem=nonsense'))).toEqual({
      ...DEFAULT_VIEW, club: 'Driver', y: 'carry',
    });
  });

  test('the old grid link opens the plot', () => {
    expect(parseView(params('show=grid')).show).toBe('plot');
  });
});

describe('viewSearch', () => {
  test('round-trips through parseView, names with spaces and & included', () => {
    const view: ExploreView = { club: 'A&B 7 Iron', last: 10, picked: ['s1', 's2'], shots: 'stock', x: 'impactLateral', y: 'spin', color: 'session', show: 'matrix', problem: 'trajectory' };
    const search = viewSearch(view);
    expect(search.startsWith('?')).toBe(true);
    expect(parseView(params(search.slice(1)))).toEqual(view);
  });

  test('the matrix is written as show=matrix, a problem other than Direction as problem=; the defaults are left out', () => {
    expect(viewSearch({ ...DEFAULT_VIEW, club: 'Driver' })).toBe('?club=Driver&last=6&shots=all&x=ftp&y=spinAxis&color=none');
    expect(viewSearch({ ...DEFAULT_VIEW, club: 'Driver', show: 'matrix' })).toBe('?club=Driver&last=6&shots=all&x=ftp&y=spinAxis&color=none&show=matrix');
    expect(viewSearch({ ...DEFAULT_VIEW, club: 'Driver', show: 'matrix', problem: 'geometry' }))
      .toBe('?club=Driver&last=6&shots=all&x=ftp&y=spinAxis&color=none&show=matrix&problem=geometry');
    // The plot keeps the problem it was opened from, so Matrix returns to it.
    expect(viewSearch({ ...DEFAULT_VIEW, club: 'Driver', problem: 'distance' })).toBe('?club=Driver&last=6&shots=all&x=ftp&y=spinAxis&color=none&problem=distance');
  });

  test('the default view without a club', () => {
    expect(parseView(params(viewSearch(DEFAULT_VIEW).slice(1)))).toEqual(DEFAULT_VIEW);
  });

  test('a session link: that session and club, all shots, slice diagnosis', () => {
    const link = exploreSessionLink('Driver', 's1');
    expect(link).toBe('/explore?club=Driver&sessions=s1');
    const v = parseView(params(link.split('?')[1]!));
    expect(v).toEqual({ ...DEFAULT_VIEW, club: 'Driver', picked: ['s1'] });
  });
});

describe('presets', () => {
  test('the eleven from the design, in order', () => {
    expect(PRESETS.map((p) => [p.label, p.x, p.y])).toEqual([
      ['Slice diagnosis', 'ftp', 'spinAxis'],
      ['Start direction', 'ftt', 'launchH'],
      ['Horizontal gear effect', 'impactLateral', 'spinAxis'],
      ['Vertical gear effect', 'impactVertical', 'spin'],
      ['Iron compression', 'dynamicLoft', 'smash'],
      ['Excessive launch', 'dynamicLoft', 'launchV'],
      ['Distance efficiency', 'ballSpeed', 'carry'],
      ['Energy transfer', 'clubSpeed', 'ballSpeed'],
      ['Low-point control', 'lowPoint', 'aoa'],
      ['Swing geometry', 'swingH', 'clubPath'],
      ['Stopping power', 'spin', 'descentV'],
    ]);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(11);
  });

  test('presetOf finds the preset for an X and Y, or none', () => {
    expect(presetOf('ftp', 'spinAxis')?.label).toBe('Slice diagnosis');
    expect(presetOf('spinAxis', 'ftp')).toBeNull();
    expect(presetOf('ftp', 'carry')).toBeNull();
  });
});

describe('scope', () => {
  test('toScope and withScope carry club, sessions and shots', () => {
    const view: ExploreView = { ...DEFAULT_VIEW, club: 'Driver', last: 3, shots: 'stock', y: 'carry' };
    const scope = toScope(view);
    expect(scope).toMatchObject({ club: 'Driver', last: 3, picked: null, shots: 'stock' });
    expect(withScope(view, { ...scope, club: '7 Iron', picked: ['s9'], band: 'p10p90' })).toEqual({ ...view, club: '7 Iron', picked: ['s9'] });
  });
});

describe('clubs', () => {
  test('defaultClub: Driver when the library has driver shots, even if another club has more', () => {
    expect(defaultClub([row('s1', [['7 Iron', 40], ['Driver', 5]])])).toBe('Driver');
  });

  test('exploreClub: the club in the URL while the library has it, else the default club (Driver first)', () => {
    const rows = [row('s1', [['7 Iron', 40], ['Driver', 5]])];
    expect(exploreClub('7 Iron', rows)).toBe('7 Iron');
    expect(exploreClub('Sand Wedge', rows)).toBe('Driver');
    expect(exploreClub(null, rows)).toBe('Driver');
    expect(exploreClub('Sand Wedge', [row('s1', [['7 Iron', 10], ['PW', 30]])])).toBe('PW');
    expect(exploreClub('Driver', [row('s1', [['Driver', 0], ['PW', 3]])])).toBe('PW');
  });

  test('defaultClub: else the most-shot club; null for an empty library', () => {
    expect(defaultClub([row('s1', [['7 Iron', 10], ['PW', 30]]), row('s2', [['7 Iron', 25]])])).toBe('7 Iron');
    expect(defaultClub([])).toBeNull();
    expect(defaultClub([row('s1', [['Driver', 0], ['PW', 3]])])).toBe('PW');
  });

  test('mostUsedClub: the club with the most shots; a tie goes to bag order', () => {
    expect(mostUsedClub([{ club: 'PW' }, { club: '7 Iron' }, { club: 'PW' }])).toBe('PW');
    expect(mostUsedClub([{ club: 'PW' }, { club: 'Driver' }])).toBe('Driver');
    expect(mostUsedClub([])).toBeNull();
  });
});

test('toExploreShot: the shot label, or its row number', () => {
  const s = { id: 'x', sessionId: 's1', importId: 'i', sourceRow: 7, shotLabel: null, club: 'Driver', excluded: false, m: { carry: 200 } } as unknown as LibraryShot;
  expect(toExploreShot(s, true)).toEqual({ id: 'x', sessionId: 's1', label: '7', m: { carry: 200 }, excluded: true });
  expect(toExploreShot({ ...s, shotLabel: '12' }, false).label).toBe('12');
});

test('list sections: club and strike first, then ball flight; never altitude', () => {
  expect(LIST_SECTIONS.map((s) => s.title)).toEqual(['Club and strike', 'Ball flight']);
  const [club, ball] = LIST_SECTIONS;
  expect(club!.keys).toContain('ftp');
  expect(club!.keys).toContain('impactLateral');
  expect(club!.keys).not.toContain('spinAxis');
  expect(ball!.keys).toContain('spinAxis');
  expect(ball!.keys).toContain('ballSpeed');
  expect([...club!.keys, ...ball!.keys]).not.toContain('altitude');
});

describe('remembered view', () => {
  beforeEach(() => forgetView());

  test('remembers the last search until forgotten', () => {
    expect(rememberedView()).toBeNull();
    rememberView('?y=carry');
    expect(rememberedView()).toBe('?y=carry');
    forgetView();
    expect(rememberedView()).toBeNull();
  });
});

describe('picking', () => {
  test('a click adds a shot at the end of the pick, or takes it out', () => {
    expect(togglePicked(['a'], 'b')).toEqual(['a', 'b']);
    expect(togglePicked(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  test('a box replaces the pick, or with Shift adds the shots not yet picked, in the box order', () => {
    expect(brushPicked(['a'], ['c', 'b'], false)).toEqual(['c', 'b']);
    expect(brushPicked(['a', 'b'], ['b', 'c', 'd'], true)).toEqual(['a', 'b', 'c', 'd']);
    expect(brushPicked(['a'], [], true)).toEqual(['a']);
    expect(brushPicked(['a'], [], false)).toEqual([]);
  });
});
