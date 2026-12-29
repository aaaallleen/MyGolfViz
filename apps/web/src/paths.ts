import { sessionExploreSearch } from './local/explore/exploreView';
import { useWorkingSet } from './state/store';

export interface AppPaths {
  home: string;
  load: string;
  overview: string;
  inspect: string;
  /** The Compare page; null in the public build, which has none. */
  compare: string | null;
  /** The Gapping page; null in the public build, which has none. */
  gapping: string | null;
  /** The Explore page for a club of the open session; null in the public build, which has none. */
  explore: ((club: string) => string) | null;
}

/** The app's own links, so shared components work in both the public and the local build. */
export function useAppPaths(): AppPaths {
  const { sessionId } = useWorkingSet();
  if (import.meta.env.VITE_APP_MODE === 'local') {
    if (!sessionId) {
      return { home: '/sessions', load: '/import', overview: '/sessions', inspect: '/sessions', compare: '/compare', gapping: '/gapping', explore: () => '/explore' };
    }
    const id = encodeURIComponent(sessionId);
    return {
      home: '/sessions', load: `/import?session=${id}`, overview: `/sessions/${id}`, inspect: `/sessions/${id}/inspect`, compare: '/compare', gapping: '/gapping',
      explore: (club) => `/explore${sessionExploreSearch(club, sessionId)}`,
    };
  }
  return { home: '/', load: '/', overview: '/overview', inspect: '/inspect', compare: null, gapping: null, explore: null };
}
