import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MANUAL_URL } from '../mode';
import { HelpPage } from './HelpPage';

describe('HelpPage heading', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is just "Help" in local mode', () => {
    vi.stubEnv('VITE_APP_MODE', 'local');
    render(<HelpPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Help$/);
    expect(screen.queryByRole('heading', { name: 'Get the local version' })).toBeNull();
  });

  it('keeps "Help / Get Local Version" in public mode', () => {
    vi.stubEnv('VITE_APP_MODE', 'public');
    render(<HelpPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Help / Get Local Version');
  });
});

describe('HelpPage manual link', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['local', 'public'])('links to the full manual on GitHub in a new tab in %s mode', (mode) => {
    vi.stubEnv('VITE_APP_MODE', mode);
    render(<HelpPage />);
    const link = screen.getByRole('link', { name: 'Read the full manual' });
    expect(link).toHaveAttribute('href', MANUAL_URL);
    // A new tab, so the browser viewer's analysis (kept only in this tab) isn't lost.
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it("points at the manual in this repository's main branch", () => {
    expect(MANUAL_URL).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/docs\/manual\.md$/);
  });
});
