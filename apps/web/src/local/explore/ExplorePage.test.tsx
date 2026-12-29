import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { formatMeasurement } from '@fsa/domain';
import { useWorkingSet, WorkingSetProvider } from '../../state/store';
import { sessionToWorkingSet } from '../sessionToWorkingSet';
import { useSessionSync } from '../useSessionSync';
import type { ImportRow, LibraryShot, SessionRow, ShotOut } from '../api';

vi.mock('../api', () => ({
  listSessions: vi.fn(),
  listLibraryShots: vi.fn(),
  patchExclusions: vi.fn(),
  patchSession: vi.fn(),
  ApiError: class ApiError extends Error {
    constructor(public status: number, detail: string) { super(detail); }
  },
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
import * as api from '../api';
import ExplorePage from './ExplorePage';
import { forgetView, rememberView } from './exploreView';

const session = (id: string, name: string, day: number, clubs: Record<string, number>): SessionRow =>
  ({
    id, name, date: `2026-01-0${day}`, notes: '', handedness: 'right',
    createdAt: `2026-01-0${day}T10:00:00Z`, updatedAt: '', fileCount: 1,
    shotCount: Object.values(clubs).reduce((a, b) => a + b, 0),
    clubs: Object.entries(clubs).map(([club, count]) => ({ club, count })),
  }) as SessionRow;

// 7 Iron has more shots than Driver, but Driver is the default club.
const SESSIONS = [session('c', 'Late', 3, { Driver: 3, '7 Iron': 4 }), session('a', 'Early', 1, { Driver: 3, '7 Iron': 4 })];

let n = 0;
const shot = (id: string, sessionId: string, club: string, m: Record<string, number>, excluded = false): LibraryShot =>
  ({ id, sessionId, importId: 'i', sourceRow: ++n, club, excluded, shotLabel: String(n), m }) as unknown as LibraryShot;

// Face to path and spin axis rise together; face to target is constant (= face to path + club path).
const DRIVER = [
  shot('d1', 'a', 'Driver', { ftp: 1, spinAxis: 2.1, clubPath: 2, ftt: 3, clubSpeed: 100, carry: 230, impactLateral: 0.2, altitude: 50 }),
  shot('d2', 'a', 'Driver', { ftp: 2, spinAxis: 4.2, clubPath: 1, ftt: 3, clubSpeed: 103, carry: 228, impactLateral: -0.1, altitude: 50 }),
  shot('d3', 'a', 'Driver', { ftp: 3, clubPath: 0, ftt: 3, clubSpeed: 101, carry: 225, altitude: 50 }),
  shot('d4', 'c', 'Driver', { ftp: 4, spinAxis: 7.8, clubPath: -1, ftt: 3, clubSpeed: 99, carry: 220, impactLateral: 0.4, altitude: 50 }),
  shot('d5', 'c', 'Driver', { ftp: 5, spinAxis: 10.1, clubPath: -2, ftt: 3, clubSpeed: 104, carry: 215, impactLateral: 0.3, altitude: 50 }, true),
  shot('d6', 'c', 'Driver', { ftp: 6, spinAxis: 12, clubPath: -3, ftt: 3, clubSpeed: 102, carry: 210, altitude: 50 }),
];
const IRONS = ['a', 'a', 'a', 'a', 'c', 'c', 'c', 'c'].map((sid, i) =>
  shot(`i${i}`, sid, '7 Iron', { ftp: i, spinAxis: i * 2, carry: 150 + i }));

let SHOTS: LibraryShot[];
beforeEach(() => {
  forgetView();
  SHOTS = [...DRIVER, ...IRONS];
  vi.mocked(api.listSessions).mockReset().mockResolvedValue(SESSIONS);
  vi.mocked(api.listLibraryShots).mockReset().mockImplementation(async ({ club, sessionIds } = {}) =>
    SHOTS.filter((s) => (!club || s.club === club) && (!sessionIds || sessionIds.includes(s.sessionId))));
  vi.mocked(api.patchExclusions).mockReset().mockResolvedValue({} as never);
  vi.mocked(toast.error).mockReset();
});

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{`${loc.pathname}${loc.search}`}</output>;
}

function renderExplore(url = '/explore') {
  return render(
    <WorkingSetProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </MemoryRouter>
    </WorkingSetProvider>,
  );
}

const select = (label: string) => screen.getByLabelText(label, { selector: 'select' }) as HTMLSelectElement;
const plot = () => screen.getByRole('group', { name: /against/ });
const dots = () => within(plot()).getAllByRole('button');
const where = () => screen.getByTestId('where').textContent!;
const params = () => new URLSearchParams(where().split('?')[1] ?? '');

async function ready() {
  await screen.findByText(/shots? ha(ve|s) both$/);
}

describe('ExplorePage', () => {
  test('opens on Driver with slice diagnosis: face to path against spin axis', async () => {
    renderExplore();
    await ready();
    expect(screen.getByRole('heading', { level: 1, name: 'Explore' })).toBeInTheDocument();
    expect(select('Club').value).toBe('Driver');
    expect(select('Preset').selectedOptions[0]!.textContent).toBe('Slice diagnosis');
    expect(select('X').value).toBe('ftp');
    expect(select('Y').value).toBe('spinAxis');
    expect(select('Colour').value).toBe('none');
    expect(screen.getByText('5 of 6 shots have both')).toBeInTheDocument();
    expect(screen.getByText(/^r = \+[01]\.\d\d · strong$/)).toBeInTheDocument();
    expect(screen.getByText(/^Spearman ρ = \+1\.00$/)).toBeInTheDocument();
    expect(plot()).toHaveAccessibleName('Face to path against Spin axis, one dot per shot');
    expect(dots()).toHaveLength(5);
    expect(plot().querySelectorAll('[data-role="trend"]')).toHaveLength(1);
    expect(screen.getByText('All 5 shots', { selector: '.explore-numbers__basis' })).toBeInTheDocument();
  });

  test('without Driver shots it opens on the most-shot club', async () => {
    vi.mocked(api.listSessions).mockResolvedValue([session('a', 'Early', 1, { '7 Iron': 8, PW: 2 })]);
    renderExplore();
    await ready();
    expect(select('Club').value).toBe('7 Iron');
  });

  test('a club the library no longer has falls back to Driver', async () => {
    renderExplore('/explore?club=Sand%20Wedge');
    await ready();
    expect(select('Club').value).toBe('Driver');
  });

  test('the scope bar has no Band control', async () => {
    renderExplore();
    await ready();
    expect(screen.getByRole('group', { name: 'Shots' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Band' })).not.toBeInTheDocument();
  });

  test('choosing Y by hand puts it in the URL and the preset reads Custom', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Y'), 'carry');
    await waitFor(() => expect(params().get('y')).toBe('carry'));
    expect(select('Preset').value).toBe('custom');
    expect(select('Preset').selectedOptions[0]!.textContent).toBe('Custom');
  });

  test('a preset sets X and Y', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Preset'), 'energy');
    await waitFor(() => expect(select('X').value).toBe('clubSpeed'));
    expect(select('Y').value).toBe('ballSpeed');
    expect(params().get('x')).toBe('clubSpeed');
    expect(params().get('y')).toBe('ballSpeed');
  });

  test('Stock shots only leaves the excluded shot out', async () => {
    renderExplore();
    await ready();
    await userEvent.click(screen.getByRole('button', { name: 'Stock shots only' }));
    expect(await screen.findByText('4 of 5 shots have both')).toBeInTheDocument();
    expect(params().get('shots')).toBe('stock');
  });

  test('what moves with spin axis: club and strike, then ball flight; never Y or altitude', async () => {
    renderExplore();
    await ready();
    const list = screen.getByRole('region', { name: 'What moves with Spin axis' });
    expect(within(list).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Club and strike', 'Ball flight']);
    const names = within(list).getAllByRole('listitem').map((li) => li.querySelector('.explore-moves__name')!.firstChild!.textContent);
    expect(names).toContain('Face to path');
    expect(names).toContain('Club path');
    expect(names).not.toContain('Spin axis');
    expect(names).not.toContain('Altitude');
    // Face to target is the same on every shot: no r, so not listed.
    expect(names).not.toContain('Face to target');
    expect(names[0]).toBe('Face to path');
  });

  test('club path against face to path carries the dependent-pair note', async () => {
    renderExplore('/explore?x=clubPath&y=ftp');
    await ready();
    expect(screen.getByText(/^Dependent pair: the launch monitor computes face to path/, { selector: '.explore-numbers p' })).toBeInTheDocument();
  });

  test('one session: only its shots; two drawn is too few for r or a line', async () => {
    renderExplore('/explore?sessions=a');
    await ready();
    expect(screen.getByText('2 of 3 shots have both')).toBeInTheDocument();
    expect(dots()).toHaveLength(2);
    expect(screen.getByText('Too few shots for r or a trend line (3 needed)')).toBeInTheDocument();
    expect(screen.queryByText(/^r = /)).not.toBeInTheDocument();
    expect(plot().querySelector('[data-role="trend"]')).toBeNull();
    expect(screen.getAllByText('Few shots: read with care').length).toBeGreaterThan(0);
  });

  test('a shot missing Y is not drawn and never sits at 0', async () => {
    renderExplore();
    await ready();
    expect(plot().querySelector('[data-shot-id="d3"]')).toBeNull();
  });

  test('colour by session shows a legend entry per session', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Colour'), 'session');
    const legend = await screen.findByRole('list', { name: 'Colour by session' });
    expect(within(legend).getByText(/^Early/)).toBeInTheDocument();
    expect(within(legend).getByText(/^Late/)).toBeInTheDocument();
  });

  test('colour by a signed measurement: a named legend with 0 between two half ramps', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Colour'), 'clubPath');
    const legend = screen.getByRole('group', { name: 'Colour by club path' });
    expect(within(legend).getByText(formatMeasurement('clubPath', 0))).toBeInTheDocument();
    expect(legend.querySelectorAll('.explore-legend__ramp')).toHaveLength(2);
    await userEvent.selectOptions(select('Colour'), 'carry');
    const seq = screen.getByRole('group', { name: 'Colour by carry' });
    expect(seq.querySelectorAll('.explore-legend__ramp')).toHaveLength(1);
  });

  test('colour by a measurement: a shot without it is hollow', async () => {
    renderExplore('/explore?color=impactLateral');
    await ready();
    const hollow = plot().querySelectorAll('[data-hollow="true"]');
    expect([...hollow].map((c) => c.getAttribute('data-shot-id'))).toEqual(['d6']);
    expect(screen.getByText(/no lateral impact/i)).toBeInTheDocument();
  });

  test('no shot with both: says so instead of a plot', async () => {
    renderExplore('/explore?x=lowPoint');
    await ready();
    expect(screen.getByText('No shots have both Low point and Spin axis')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /against/ })).not.toBeInTheDocument();
  });
});

describe('picking shots', () => {
  const dot = (id: string) => plot().querySelector(`[data-shot-id="${id}"]`) as Element;
  const basisTexts = () =>
    [...document.querySelectorAll('.explore-numbers__basis, .explore-moves__basis')].map((e) => e.textContent);

  test('clicking dots picks them; the numbers and the list describe the pick; Clear unpicks', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d1'));
    await userEvent.click(dot('d4'));
    expect(basisTexts()).toEqual(['Picked 2 of 5', 'Picked 2 of 5']);
    expect(dot('d1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Too few shots for r or a trend line (3 needed)')).toBeInTheDocument();
    await userEvent.click(dot('d4'));
    expect(basisTexts()).toEqual(['Picked 1 of 5', 'Picked 1 of 5']);
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(basisTexts()).toEqual(['All 5 shots', 'All 5 shots']);
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
  });

  test('Open in Compare sends the picked shots in pick order', async () => {
    renderExplore();
    await ready();
    expect(screen.queryByRole('link', { name: 'Open in Compare' })).not.toBeInTheDocument();
    await userEvent.click(dot('d4'));
    await userEvent.click(dot('d1'));
    await userEvent.click(screen.getByRole('link', { name: 'Open in Compare' }));
    expect(where()).toBe('/compare?a=d4&b=d1');
  });

  test('more than four picked: no Open in Compare, and a hint', async () => {
    renderExplore();
    await ready();
    for (const id of ['d1', 'd2', 'd4', 'd5', 'd6']) await userEvent.click(dot(id));
    expect(basisTexts()[0]).toBe('Picked 5 of 5');
    expect(screen.queryByRole('link', { name: 'Open in Compare' })).not.toBeInTheDocument();
    expect(screen.getByText('Pick up to 4 shots to open them in Compare')).toBeInTheDocument();
  });

  test('picks survive a colour change; a picked shot that is not drawn stays picked and comes back', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d1'));
    await userEvent.click(dot('d6'));
    await userEvent.selectOptions(select('Colour'), 'session');
    expect(basisTexts()[0]).toBe('Picked 2 of 5');
    // d6 has no lateral impact, so it isn't drawn against it.
    await userEvent.selectOptions(select('Y'), 'impactLateral');
    await waitFor(() => expect(basisTexts()[0]).toBe('Picked 1 of 4'));
    expect(screen.getByText("1 picked shot isn't drawn here")).toBeInTheDocument();
    await userEvent.selectOptions(select('Y'), 'spinAxis');
    await waitFor(() => expect(basisTexts()[0]).toBe('Picked 2 of 5'));
    expect(dot('d6')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/drawn here$/)).not.toBeInTheDocument();
  });

  test('Stock shots only hides a picked excluded shot; All shots brings it back picked', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d5'));
    await userEvent.click(dot('d1'));
    await userEvent.click(screen.getByRole('button', { name: 'Stock shots only' }));
    await waitFor(() => expect(basisTexts()[0]).toBe('Picked 1 of 4'));
    expect(screen.getByText("1 picked shot isn't drawn here")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All shots' }));
    await waitFor(() => expect(basisTexts()[0]).toBe('Picked 2 of 5'));
    expect(dot('d5')).toHaveAttribute('aria-pressed', 'true');
  });

  test('picking a dot while a picked shot is hidden keeps the hidden one', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d6'));
    await userEvent.selectOptions(select('Y'), 'impactLateral');
    await waitFor(() => expect(basisTexts()[0]).toBe('All 4 shots'));
    await userEvent.click(dot('d1'));
    expect(basisTexts()[0]).toBe('Picked 1 of 4');
    await userEvent.selectOptions(select('Y'), 'spinAxis');
    await waitFor(() => expect(basisTexts()[0]).toBe('Picked 2 of 5'));
  });

  test('Clear works when every picked shot is hidden', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d6'));
    await userEvent.selectOptions(select('Y'), 'impactLateral');
    await waitFor(() => expect(screen.getByText("1 picked shot isn't drawn here")).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByText(/drawn here$/)).not.toBeInTheDocument();
    await userEvent.selectOptions(select('Y'), 'spinAxis');
    await waitFor(() => expect(basisTexts()[0]).toBe('All 5 shots'));
  });

  test('the hint tells keyboard users how to pick and open the menu', async () => {
    renderExplore();
    await ready();
    expect(screen.getByText(/Enter picks/)).toHaveTextContent(/Shift\+F10 opens a shot's menu/);
  });
});

describe('the remembered view', () => {
  function renderWithTab(url: string) {
    return render(
      <WorkingSetProvider>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="*" element={null} />
          </Routes>
          <Link to="/explore">Explore tab</Link>
          <Where />
        </MemoryRouter>
      </WorkingSetProvider>,
    );
  }

  test('the Explore tab (a push to bare /explore) reopens the last view', async () => {
    renderWithTab('/explore?y=carry');
    await ready();
    await userEvent.click(screen.getByRole('link', { name: 'Explore tab' }));
    await waitFor(() => expect(params().get('y')).toBe('carry'));
    expect(select('Y').value).toBe('carry');
  });

  test('opening bare /explore directly (not a push) keeps the default view', async () => {
    rememberView('?y=carry');
    renderWithTab('/explore');
    await ready();
    expect(where()).toBe('/explore');
    expect(select('Y').value).toBe('spinAxis');
  });
});

describe('the dot menu', () => {
  const dot = (id: string) => plot().querySelector(`[data-shot-id="${id}"]`) as Element;
  const openMenu = async (id: string) => {
    fireEvent.contextMenu(dot(id), { clientX: 20, clientY: 20 });
    return screen.findByRole('menu');
  };

  test('right-click: Exclude shot saves the exclusion; the shot is marked, and Stock only leaves it out', async () => {
    renderExplore();
    await ready();
    const menu = await openMenu('d4');
    expect(within(menu).getByRole('menuitem', { name: 'Open in Shot Inspector' })).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Exclude shot' }));
    expect(api.patchExclusions).toHaveBeenCalledWith('c', { exclude: ['d4'], include: [] });
    await waitFor(() => expect(dot('d4')).toHaveAttribute('data-excluded', 'true'));
    expect(screen.getByText('2 excluded shots are included here · choose Stock shots only to leave them out')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stock shots only' }));
    expect(await screen.findByText('3 of 4 shots have both')).toBeInTheDocument();
    expect(plot().querySelector('[data-shot-id="d4"]')).toBeNull();
  });

  test('a failed save says so and shows the shot included again', async () => {
    vi.mocked(api.patchExclusions).mockRejectedValue(new Error('down'));
    renderExplore();
    await ready();
    await userEvent.click(within(await openMenu('d4')).getByRole('menuitem', { name: 'Exclude shot' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't save exclusions"));
    expect(dot('d4')).not.toHaveAttribute('data-excluded');
  });

  test('an excluded shot offers Include shot', async () => {
    renderExplore();
    await ready();
    const menu = await openMenu('d5');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Include shot' }));
    expect(api.patchExclusions).toHaveBeenCalledWith('c', { exclude: [], include: ['d5'] });
    await waitFor(() => expect(dot('d5')).not.toHaveAttribute('data-excluded'));
  });

  test('keyboard: Shift+F10 on a dot opens the menu; Open in Shot Inspector opens that shot', async () => {
    renderExplore();
    await ready();
    act(() => { (dot('d4') as SVGElement).focus(); });
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const menu = await screen.findByRole('menu');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Open in Shot Inspector' }));
    expect(where()).toBe('/sessions/c/inspect?shot=d4');
  });

  test('keyboard: Exclude shot under Stock only leaves focus in the plot, not the page', async () => {
    renderExplore('/explore?club=Driver&shots=stock');
    await ready();
    act(() => { (dot('d4') as SVGElement).focus(); });
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const menu = await screen.findByRole('menu');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Exclude shot' }));
    await waitFor(() => expect(plot().querySelector('[data-shot-id="d4"]')).toBeNull());
    await waitFor(() => expect(plot().contains(document.activeElement)).toBe(true));
    expect(document.activeElement).toHaveAttribute('role', 'button');
  });

  describe('a shot of the session open in the app', () => {
    const imports = [{ id: 'i', ordinal: 1, originalFilename: 'a.csv', displayName: null, sha256: 'sha', byteLength: 1, parserVersion: 'p', shotCount: 3, importedAt: '', warnings: [], summaryRowCount: 0, sessionId: 'c' }] as unknown as ImportRow[];
    const asShotOut = (s: LibraryShot) => ({ ...s, flags: [], location: null, mode: null, raw: {}, shotType: null }) as unknown as ShotOut;

    function OpenSession({ children }: { children: React.ReactNode }) {
      const ws = useWorkingSet();
      useSessionSync();
      useEffect(() => {
        const c = SESSIONS[0]!;
        ws.loadSession({ sessionId: 'c', ...sessionToWorkingSet(c, imports, DRIVER.filter((s) => s.sessionId === 'c').map(asShotOut)), keepView: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return ws.sessionId === 'c' ? <>{children}<output data-testid="store-excluded">{[...ws.excludedIds].sort().join(',')}</output></> : null;
    }

    test('goes through the open session, which saves it once', async () => {
      render(
        <WorkingSetProvider>
          <OpenSession>
            <MemoryRouter initialEntries={['/explore']}>
              <Routes><Route path="/explore" element={<ExplorePage />} /></Routes>
            </MemoryRouter>
          </OpenSession>
        </WorkingSetProvider>,
      );
      await ready();
      expect(screen.getByTestId('store-excluded').textContent).toBe('d5');
      await userEvent.click(within(await openMenu('d4')).getByRole('menuitem', { name: 'Exclude shot' }));
      await waitFor(() => expect(screen.getByTestId('store-excluded').textContent).toBe('d4,d5'));
      await waitFor(() => expect(api.patchExclusions).toHaveBeenCalledTimes(1));
      // A late second save would land after the first; give it the time to.
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(api.patchExclusions).toHaveBeenCalledTimes(1);
      expect(api.patchExclusions).toHaveBeenCalledWith('c', { exclude: ['d4'], include: [] });
      expect(dot('d4')).toHaveAttribute('data-excluded', 'true');
    });

    test('a failed save rolls the open session back, and the plot follows', async () => {
      vi.mocked(api.patchExclusions).mockRejectedValue(new Error('down'));
      render(
        <WorkingSetProvider>
          <OpenSession>
            <MemoryRouter initialEntries={['/explore']}>
              <Routes><Route path="/explore" element={<ExplorePage />} /></Routes>
            </MemoryRouter>
          </OpenSession>
        </WorkingSetProvider>,
      );
      await ready();
      await userEvent.click(within(await openMenu('d4')).getByRole('menuitem', { name: 'Exclude shot' }));
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't save exclusions"));
      await waitFor(() => expect(dot('d4')).not.toHaveAttribute('data-excluded'));
      expect(toast.error).toHaveBeenCalledTimes(1);
    });
  });
});

describe('the matrix', () => {
  const matrix = (name = 'Direction') => screen.getByRole('table', { name });
  const cellsIn = (name = 'Direction') => within(matrix(name)).getAllByRole('button');
  const showMatrix = () => userEvent.click(screen.getByRole('button', { name: 'Matrix' }));
  const showPlot = () => userEvent.click(screen.getByRole('button', { name: 'Plot' }));
  const problem = (name: string) => userEvent.click(screen.getByRole('button', { name }));
  const matrixBasis = () => document.querySelector('.explore-matrix__basis')?.textContent;
  const dot = (id: string) => plot().querySelector(`[data-shot-id="${id}"]`) as Element;

  test('Matrix puts show=matrix in the URL, hides Preset, X, Y and Colour, and opens on Direction', async () => {
    renderExplore();
    await ready();
    await showMatrix();
    expect(params().get('show')).toBe('matrix');
    expect(params().get('problem')).toBeNull();
    for (const label of ['Preset', 'X', 'Y', 'Colour']) expect(screen.queryByLabelText(label, { selector: 'select' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /against/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Direction' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Where the ball starts and how it curves')).toBeInTheDocument();
    // 5 inputs × 4 outcomes; launch H, curve, lateral and spin loft have no values but keep their cells.
    expect(cellsIn()).toHaveLength(20);
    // With nothing picked the scope bar already says which shots: no second line, no Clear.
    expect(matrixBasis()).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  test('a cell is named by its pair, r, ρ, shots, and what the pair diagnoses', async () => {
    renderExplore();
    await ready();
    await showMatrix();
    const m = within(matrix());
    expect(m.getByRole('button', {
      name: /^Face to path and Spin axis: r \+[01]\.\d\d, strong, ρ \+1\.00, 5 shots, key relationship, Slice\/draw diagnosis, shown in the plot$/,
    })).toBeInTheDocument();
    expect(m.getByRole('button', {
      name: /^Lateral impact and Spin axis: r [+−]?\d\.\d\d, \w+, ρ [+−]?\d\.\d\d, 4 shots, few shots, key relationship, Horizontal gear effect$/,
    })).toBeInTheDocument();
    // Face to target is the same on every shot.
    const flat = m.getByRole('button', { name: 'Face to target and Spin axis: no r, every shot has the same face to target, 5 shots' });
    expect(flat).toHaveTextContent('no spread');
    // No shot has launch H: the cell stays, empty, and says why.
    const none = m.getByRole('button', { name: 'Face to target and Launch H: no r, no shot has launch H, 0 shots, key relationship, Starting direction' });
    expect(none).toHaveAttribute('data-blank', 'true');
    expect(none).toHaveTextContent('no data');
  });

  test('Problem switches the matrix: Trajectory hides spin against spin; Distance has its note', async () => {
    renderExplore();
    await ready();
    await showMatrix();
    await problem('Trajectory');
    expect(params().get('problem')).toBe('trajectory');
    expect(cellsIn('Trajectory')).toHaveLength(19);
    expect(within(matrix('Trajectory')).getByText('Same measurement')).toBeInTheDocument();
    await problem('Distance');
    expect(cellsIn('Distance')).toHaveLength(18);
    expect(screen.getByText(/^Carry doesn't follow spin or launch in a straight line/)).toBeInTheDocument();
    expect(screen.queryByText(/^Face to path and lateral impact move spin axis together/)).not.toBeInTheDocument();
  });

  test('clicking face to path against spin axis opens the plot as Slice diagnosis', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Y'), 'carry');
    await showMatrix();
    await userEvent.click(within(matrix()).getByRole('button', { name: /^Face to path and Spin axis:/ }));
    expect(params().get('show')).toBeNull();
    expect(params().get('x')).toBe('ftp');
    expect(params().get('y')).toBe('spinAxis');
    await ready();
    expect(select('Preset').selectedOptions[0]!.textContent).toBe('Slice diagnosis');
  });

  test('a cell opens with its input on X and its outcome on Y; Matrix then returns to the same problem', async () => {
    renderExplore();
    await ready();
    await showMatrix();
    await problem('Distance');
    await userEvent.click(within(matrix('Distance')).getByRole('button', { name: /^Club speed and Carry:/ }));
    expect(params().get('x')).toBe('clubSpeed');
    expect(params().get('y')).toBe('carry');
    expect(params().get('problem')).toBe('distance');
    await ready();
    await showMatrix();
    expect(matrix('Distance')).toBeInTheDocument();
  });

  test('picked shots carry into the matrix, and Clear goes back to every shot', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d1'));
    await userEvent.click(dot('d4'));
    await showMatrix();
    expect(matrixBasis()).toBe('Picked 2 of 6');
    expect(screen.getByText('Few shots: read with care')).toBeInTheDocument();
    const two = within(matrix()).getByRole('button', { name: /^Face to path and Spin axis: no r, too few shots, 2 shots/ });
    expect(two).toHaveTextContent('2 shots');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(matrixBasis()).toBeUndefined();
    expect(within(matrix()).getByRole('button', { name: /^Face to path and Spin axis: r / })).toBeInTheDocument();
  });

  test('Stock shots only hides a picked excluded shot from the matrix; All shots brings it back', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d5'));
    await userEvent.click(dot('d1'));
    await showMatrix();
    expect(matrixBasis()).toBe('Picked 2 of 6');
    await userEvent.click(screen.getByRole('button', { name: 'Stock shots only' }));
    await waitFor(() => expect(matrixBasis()).toBe('Picked 1 of 5'));
    expect(screen.getByText("1 picked shot isn't in these shots")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All shots' }));
    await waitFor(() => expect(matrixBasis()).toBe('Picked 2 of 6'));
  });

  test('opening a cell no picked shot has keeps the pick', async () => {
    renderExplore();
    await ready();
    await userEvent.click(dot('d1'));
    await userEvent.click(dot('d4'));
    await showMatrix();
    await userEvent.click(within(matrix()).getByRole('button', { name: /^Face to target and Launch H:/ }));
    expect(await screen.findByText('No shots have both Face to target and Launch H')).toBeInTheDocument();
    await showMatrix();
    expect(matrixBasis()).toBe('Picked 2 of 6');
  });

  test('Enter on a cell opens the plot with focus on Plot, not the page', async () => {
    renderExplore('/explore?club=Driver&show=matrix');
    const cell = await within(await screen.findByRole('table', { name: 'Direction' })).findByRole('button', { name: /^Face to path and Spin axis:/ });
    cell.focus();
    await userEvent.keyboard('{Enter}');
    await ready();
    expect(screen.getByRole('button', { name: 'Plot' })).toHaveFocus();
  });

  test('under All shots the matrix says excluded shots are included; Stock only leaves them out', async () => {
    renderExplore();
    await ready();
    await showMatrix();
    expect(screen.getByText('1 excluded shot is included here · choose Stock shots only to leave it out')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stock shots only' }));
    await waitFor(() => expect(screen.queryByText(/excluded shot is included here/)).not.toBeInTheDocument());
  });

  test('Plot, then Matrix, then Plot keeps X, Y, Colour and the pick', async () => {
    renderExplore();
    await ready();
    await userEvent.selectOptions(select('Colour'), 'session');
    await userEvent.click(dot('d1'));
    await userEvent.click(dot('d2'));
    await showMatrix();
    await showPlot();
    await ready();
    expect(select('X').value).toBe('ftp');
    expect(select('Y').value).toBe('spinAxis');
    expect(select('Colour').value).toBe('session');
    expect(screen.getByText('Picked 2 of 5', { selector: '.explore-numbers__basis' })).toBeInTheDocument();
  });

  test('a matrix link shows the matrix with its legend, its note and the not-causation note', async () => {
    renderExplore('/explore?club=Driver&show=matrix');
    expect(await screen.findByRole('table', { name: 'Direction' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Matrix' })).toHaveAttribute('aria-pressed', 'true');
    const legend = screen.getByRole('list', { name: 'How to read the matrix' });
    for (const text of ['−1', '0', '+1', 'No r: under 3 shots, or no spread', 'Fewer than 5 shots', 'Key relationship']) {
      expect(within(legend).getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText('Face to path and lateral impact move spin axis together; each cell shows one at a time.')).toBeInTheDocument();
    expect(screen.getByText(/doesn't show that one causes the other/)).toBeInTheDocument();
  });

  test('no shots in scope: says so instead of a matrix', async () => {
    SHOTS = [...DRIVER.map((s) => ({ ...s, excluded: true })), ...IRONS];
    renderExplore('/explore?club=Driver&show=matrix&shots=stock');
    expect(await screen.findByText('No shots to compare')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('after moving through one matrix, the next has one tab stop on a real cell', async () => {
    renderExplore('/explore?club=Driver&show=matrix');
    const first = await within(await screen.findByRole('table', { name: 'Direction' })).findByRole('button', { name: /^Club path and Lateral:/ });
    first.focus();
    fireEvent.keyDown(first, { key: 'End' });
    await problem('Geometry');
    const stops = cellsIn('Geometry').filter((b) => b.tabIndex === 0);
    expect(stops).toHaveLength(1);
  });
});
