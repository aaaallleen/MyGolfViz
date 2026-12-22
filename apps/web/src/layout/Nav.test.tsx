import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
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
