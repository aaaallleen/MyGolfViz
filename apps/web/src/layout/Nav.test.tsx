import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Nav } from './Nav';

const renderNav = (path = '/sessions') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Nav />
    </MemoryRouter>,
  );

const navNames = () =>
  within(screen.getByRole('navigation')).getAllByRole('link').map((a) => a.getAttribute('aria-label') ?? a.textContent);

afterEach(() => vi.unstubAllEnvs());

function Where() {
  const loc = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="where">{`${loc.pathname}${loc.search}`}</output>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
    </>
  );
}

describe('a tab for the page already open', () => {
  test("keeps the page's query, so clicking it adds no history entry", async () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    render(
      <MemoryRouter initialEntries={['/sessions', '/compare?a=A&b=B']} initialIndex={1}>
        <Nav />
        <Where />
      </MemoryRouter>,
    );
    const compare = screen.getByRole('link', { name: 'Compare' });
    expect(compare).toHaveAttribute('href', '/compare?a=A&b=B');
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore');
    await userEvent.click(compare);
    expect(screen.getByTestId('where').textContent).toBe('/compare?a=A&b=B');
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('where').textContent).toBe('/sessions');
  });

  test('applies to Explore too; the + button always starts a new import', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/explore?x=ftp');
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore?x=ftp');
    expect(screen.getByRole('link', { name: 'Compare' })).toHaveAttribute('href', '/compare');
  });

  test('the + button on the import page stays a bare /import', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/import?session=s1');
    expect(screen.getByRole('link', { name: 'Load Session CSV' })).toHaveAttribute('href', '/import');
  });
});

describe('Nav (local build)', () => {
  test('Load Session CSV is a small + button that keeps its name for screen readers and as a tooltip', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav();
    const add = screen.getByRole('link', { name: 'Load Session CSV' });
    expect(add).toHaveAttribute('href', '/import');
    expect(add).toHaveAttribute('title', 'Load Session CSV');
    expect(add.textContent).toBe('');
    expect(add.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(add).toHaveClass('app-nav__add');
    expect(add).not.toHaveClass('fsa-btn--primary');
  });

  test('keeps the order Sessions, Progression, Compare, Gapping, Explore, +, Help', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav();
    expect(navNames()).toEqual(['Sessions', 'Progression', 'Compare', 'Gapping', 'Explore', 'Load Session CSV', 'Help']);
  });

  test('Explore links to /explore and is marked current there', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/explore');
    const link = screen.getByRole('link', { name: 'Explore' });
    expect(link).toHaveAttribute('href', '/explore');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('Gapping links to /gapping and is marked current there', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/gapping');
    const link = screen.getByRole('link', { name: 'Gapping' });
    expect(link).toHaveAttribute('href', '/gapping');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('Progression links to /progression and is marked current there', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/progression');
    const link = screen.getByRole('link', { name: 'Progression' });
    expect(link).toHaveAttribute('href', '/progression');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('Compare links to /compare and is marked current there', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/compare');
    const link = screen.getByRole('link', { name: 'Compare' });
    expect(link).toHaveAttribute('href', '/compare');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('is marked current on the import page', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    renderNav('/import');
    expect(screen.getByRole('link', { name: 'Load Session CSV' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('Nav (public build)', () => {
  test('Load Session CSV stays the labelled primary button', () => {
    vi.stubEnv('VITE_APP_MODE', 'public');
    renderNav('/');
    const load = screen.getByRole('link', { name: 'Load Session CSV' });
    expect(load.textContent).toBe('Load Session CSV');
    expect(load).toHaveClass('fsa-btn--primary');
    expect(load.querySelector('svg')).toBeNull();
  });

  test('has no Gapping item', () => {
    vi.stubEnv('VITE_APP_MODE', 'public');
    renderNav('/');
    expect(navNames()).not.toContain('Gapping');
    expect(screen.queryByRole('link', { name: 'Gapping' })).not.toBeInTheDocument();
  });

  test('has no Explore item', () => {
    vi.stubEnv('VITE_APP_MODE', 'public');
    renderNav('/');
    expect(navNames()).not.toContain('Explore');
  });
});
