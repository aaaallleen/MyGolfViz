import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { WorkingSetProvider } from '../state/store';
import type { SessionRow } from './api';

vi.mock('./api', () => ({
  listSessions: vi.fn(),
  deleteSession: vi.fn(),
  ApiError: class ApiError extends Error {
    constructor(public status: number, detail: string) { super(detail); }
  },
}));
import * as api from './api';
import { LibraryPage } from './LibraryPage';
import { todayLocal } from './library';

const row = (o: Partial<SessionRow> & { id: string }): SessionRow =>
  ({ name: o.id, date: '2026-11-01', notes: '', handedness: 'right', createdAt: '2026-11-01T10:00:00Z', updatedAt: '', shotCount: 10, fileCount: 1, clubs: [], ...o }) as SessionRow;
const old = row({ id: 'old', name: 'Iron work', date: '2026-10-28', shotCount: 71, fileCount: 3, clubs: [{ club: '7 Iron', count: 71, excluded: 0 }] });
const recent = row({ id: 'new', name: 'Driver range', date: todayLocal(), shotCount: 48, fileCount: 2, clubs: [{ club: 'Driver', count: 34, excluded: 0 }, { club: '3 Wood', count: 14, excluded: 0 }] });

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;
const Search = () => <div data-testid="search">{useLocation().search}</div>;
function renderPage(path = '/sessions') {
  return render(
    <WorkingSetProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/sessions" element={<><LibraryPage /><Search /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </WorkingSetProvider>,
  );
}

beforeEach(() => {
  vi.mocked(api.listSessions).mockReset().mockResolvedValue([old, recent]);
  vi.mocked(api.deleteSession).mockReset().mockResolvedValue(undefined);
});

describe('load failure', () => {
  test('a failed load says so and Retry loads the list', async () => {
    vi.mocked(api.listSessions).mockReset().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue([old, recent]);
    renderPage();
    expect(await screen.findByText("Couldn't load your sessions")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('2 sessions · 119 shots · 5 source files')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load your sessions")).toBeNull();
    expect(api.listSessions).toHaveBeenCalledTimes(2);
  });

  test('a 401 is left to the sign-in hint', async () => {
    vi.mocked(api.listSessions).mockReset().mockRejectedValue(new api.ApiError(401, 'no'));
    renderPage();
    await waitFor(() => expect(api.listSessions).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Couldn't load your sessions")).toBeNull();
  });
});

describe('list', () => {
  test('shows the totals and the rows newest first', async () => {
    renderPage();
    expect(await screen.findByText('2 sessions · 119 shots · 5 source files')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /Driver range|Iron work/ });
    expect(links.map((l) => l.textContent)).toEqual(['Driver range', 'Iron work']);
    expect(links[1]).toHaveAttribute('href', '/sessions/old');
    expect(screen.getByText('28 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('Driver 34')).toBeInTheDocument();
  });

  test('typing a club name filters the rows', async () => {
    renderPage();
    await screen.findByText('Iron work');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find a session' }), 'wood');
    expect(screen.queryByText('Iron work')).not.toBeInTheDocument();
    expect(screen.getByText('Driver range')).toBeInTheDocument();
  });

  test('delete asks first, then removes the row', async () => {
    renderPage();
    await screen.findByText('Iron work');
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Iron work' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete session' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Delete “Iron work”?')).toBeInTheDocument();
    expect(within(dialog).getByText('This removes 71 shots and 3 files from MyGolfViz. The original CSVs on your computer are not touched.')).toBeInTheDocument();
    expect(api.deleteSession).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));
    await waitFor(() => expect(api.deleteSession).toHaveBeenCalledWith('old'));
    await waitFor(() => expect(screen.queryByText('Iron work')).not.toBeInTheDocument());
  });
});

describe('sorting by column', () => {
  const names = () => screen.getAllByRole('link', { name: /Driver range|Iron work|Wedges/ }).map((l) => l.textContent);
  const header = (name: string) => screen.getByRole('columnheader', { name: new RegExp(`^${name}`) });

  test('there is no Sort by dropdown; Date is sorted newest first to start with', async () => {
    renderPage();
    await screen.findByText('Iron work');
    expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull();
    expect(header('Date')).toHaveAttribute('aria-sort', 'descending');
    for (const other of ['Session', 'Shots', 'Files']) expect(header(other)).not.toHaveAttribute('aria-sort');
    expect(screen.getByRole('columnheader', { name: 'Clubs' })).not.toHaveAttribute('aria-sort');
    expect(within(screen.getByRole('columnheader', { name: 'Clubs' })).queryByRole('button')).toBeNull();
  });

  test('clicking a header sorts by it, clicking again flips the direction, and the URL keeps it', async () => {
    const wedges = row({ id: 'w', name: 'Wedges', date: '2026-09-01', shotCount: 30, fileCount: 9 });
    vi.mocked(api.listSessions).mockResolvedValue([old, recent, wedges]);
    renderPage();
    await screen.findByText('Iron work');
    expect(names()).toEqual(['Driver range', 'Iron work', 'Wedges']);

    await userEvent.click(within(header('Shots')).getByRole('button', { name: 'Shots' }));
    expect(names()).toEqual(['Iron work', 'Driver range', 'Wedges']);
    expect(header('Shots')).toHaveAttribute('aria-sort', 'descending');
    expect(header('Date')).not.toHaveAttribute('aria-sort');

    await userEvent.click(within(header('Shots')).getByRole('button', { name: 'Shots' }));
    expect(names()).toEqual(['Wedges', 'Driver range', 'Iron work']);
    expect(header('Shots')).toHaveAttribute('aria-sort', 'ascending');

    await userEvent.click(within(header('Session')).getByRole('button', { name: 'Session' }));
    expect(names()).toEqual(['Driver range', 'Iron work', 'Wedges']);
    expect(header('Session')).toHaveAttribute('aria-sort', 'ascending');

    await userEvent.click(within(header('Files')).getByRole('button', { name: 'Files' }));
    expect(names()).toEqual(['Wedges', 'Iron work', 'Driver range']);
    expect(screen.getByTestId('search')).toHaveTextContent('sort=files-desc');
  });

  test('a sort in the URL is used when the page opens', async () => {
    renderPage('/sessions?sort=name-desc');
    await screen.findByText('Iron work');
    expect(names()).toEqual(['Iron work', 'Driver range']);
    expect(header('Session')).toHaveAttribute('aria-sort', 'descending');
  });
});

describe('calendar', () => {
  test('shows today\'s session on its day and in the side panel', async () => {
    renderPage('/sessions?view=calendar');
    const chip = await screen.findByRole('link', { name: /^Driver range/ });
    expect(chip).toHaveAttribute('href', '/sessions/new');
    expect(screen.getByRole('link', { name: 'Open Driver range' })).toHaveAttribute('href', '/sessions/new');
    expect(screen.getByText('1 session')).toBeInTheDocument();
  });

  test('clicking anywhere in a day box picks that day; a day with no session offers Add session data', async () => {
    const { container } = renderPage('/sessions?view=calendar');
    await screen.findByRole('link', { name: 'Open Driver range' });
    const box = container.querySelector<HTMLElement>('.lib-day:not(.is-out):not(.is-today)')!;
    const label = box.querySelector('.lib-day__num')!.getAttribute('aria-label')!;
    await userEvent.click(box);
    expect(box).toHaveClass('is-selected');
    expect(screen.getByRole('heading', { level: 2, name: label })).toBeInTheDocument();
    expect(screen.getByText('0 sessions')).toBeInTheDocument();
    const add = screen.getByRole('link', { name: 'Add session data' });
    expect(add.getAttribute('href')).toMatch(/^\/import\?date=\d{4}-\d{2}-\d{2}$/);
    await userEvent.click(add);
    expect(screen.getByTestId('where')).toHaveTextContent('/import');
  });

  test('a day with sessions shows Add session data above its sessions', async () => {
    renderPage('/sessions?view=calendar');
    const card = await screen.findByRole('link', { name: 'Open Driver range' });
    const add = screen.getByRole('link', { name: 'Add session data' });
    expect(add).toHaveAttribute('href', `/import?date=${todayLocal()}`);
    expect(add.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('the segmented control switches to the calendar', async () => {
    renderPage();
    await screen.findByText('Iron work');
    await userEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(await screen.findByRole('button', { name: 'Next month' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

test('with no sessions it shows the empty state and a way to import', async () => {
  vi.mocked(api.listSessions).mockResolvedValue([]);
  renderPage();
  expect(await screen.findByText('No sessions yet')).toBeInTheDocument();
  expect(screen.getByText('Load one or more FlightScope CSV exports. You choose the session they belong to and what it is called.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Load Session CSV' }));
  expect(screen.getByTestId('where')).toHaveTextContent('/import');
});

test('the List / Calendar toggle is the last thing in the header, outside the search group', async () => {
  const { container } = renderPage();
  await screen.findByRole('heading', { name: 'Sessions' });
  const head = container.querySelector('.library__head')!;
  const view = screen.getByRole('group', { name: 'View' });
  expect(head.lastElementChild!.contains(view)).toBe(true);
  expect(container.querySelector('.library__controls')!.contains(view)).toBe(false);
  await userEvent.click(within(view).getByRole('button', { name: 'Calendar' }));
  expect(head.lastElementChild!.contains(screen.getByRole('group', { name: 'View' }))).toBe(true);
});

