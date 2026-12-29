export type AppMode = 'public' | 'local';

export function readAppMode(value: string | undefined): AppMode {
  if (value === 'public' || value === 'local') return value;
  throw new Error(`Unsupported VITE_APP_MODE: ${value}. This build supports: public, local`);
}

export const PUBLIC_NAV: readonly { to: string; label: string }[] = [
  { to: '/', label: 'Load Session CSV' },
  { to: '/overview', label: 'Overview' },
  { to: '/inspect', label: 'Shot Inspector' },
  { to: '/help', label: 'Help / Get Local Version' },
];

/** `icon: 'add'` shows the item as a small + button; its label stays its accessible name and tooltip. */
export const LOCAL_NAV: readonly { to: string; label: string; icon?: 'add' }[] = [
  { to: '/sessions', label: 'Sessions' },
  { to: '/progression', label: 'Progression' },
  { to: '/compare', label: 'Compare' },
  { to: '/gapping', label: 'Gapping' },
  { to: '/explore', label: 'Explore' },
  { to: '/import', label: 'Load Session CSV', icon: 'add' },
  { to: '/help', label: 'Help' },
];

export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? 'https://github.com/';

/**
 * The user manual on GitHub. Not built on REPO_URL, whose fallback is a bare github.com in local and Mac builds:
 * the manual link shows in both builds, so it falls back to this repository.
 */
export const MANUAL_URL = `${import.meta.env.VITE_REPO_URL ?? 'https://github.com/aaaallleen/MyGolfViz'}/blob/main/docs/manual.md`;
