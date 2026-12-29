import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ViewErrorBoundary } from './components/ViewErrorBoundary';
import { OverviewPage } from './pages/OverviewPage';
import { renderWithData } from './test/renderWithData';

function Boom(): never {
  throw new Error('render failure');
}

describe('view error boundary', () => {
  let spy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { spy = vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { spy.mockRestore(); vi.unstubAllEnvs(); });

  function LoadFails(): never {
    throw new Error('Failed to fetch dynamically imported module: /assets/x.js');
  }

  test('in the local app both screens say the sessions are safe in the library, not in this tab', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    const drawn = render(<ViewErrorBoundary><Boom /></ViewErrorBoundary>);
    expect(screen.getByText("This view couldn't be drawn")).toBeInTheDocument();
    expect(screen.getByText('Your sessions are safe in your library. Choose another page or shot.')).toBeInTheDocument();
    drawn.unmount();
    render(<ViewErrorBoundary><LoadFails /></ViewErrorBoundary>);
    expect(screen.getByText("This page couldn't be loaded")).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Your sessions are safe in your library.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('in this tab');
  });

  test('in the browser build the load screen still says the analysis is loaded in this tab', () => {
    render(<ViewErrorBoundary><LoadFails /></ViewErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Your analysis is still loaded in this tab.');
  });

  test('a throwing view shows the fallback, keeps the nav and the loaded analysis, and resets on navigation', async () => {
    const user = userEvent.setup();
    const view = renderWithData(['FlightScope Golf Session.csv'], {
      route: '/boom',
      shellRoutes: (
        <Routes>
          <Route path="/boom" element={<Boom />} />
          <Route path="/overview" element={<OverviewPage />} />
        </Routes>
      ),
    });
    expect(screen.getByText("This view couldn't be drawn")).toBeInTheDocument();
    expect(screen.getByText('Your analysis is still loaded in this tab. Choose another page or shot.')).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation')[0]!;
    expect(within(nav).getAllByRole('link').map((a) => a.textContent?.trim())).toEqual(
      ['Load Session CSV', 'Overview', 'Shot Inspector', 'Help / Get Local Version']);
    expect(view.store().workingSet).not.toBeNull();
    await user.click(within(nav).getByRole('link', { name: 'Overview' }));
    expect(screen.queryByText("This view couldn't be drawn")).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(view.store().workingSet).not.toBeNull();
  });
});
