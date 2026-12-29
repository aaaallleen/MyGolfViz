import { compareClubs } from '@fsa/domain';

// Shared by the session pages of both builds, so it imports nothing from local/: the public build carries no Explore code.

/** The Explore page for one session and club: '/explore?club=Driver&sessions=s1'. Explore fills in the rest of the view. */
export function exploreSessionLink(club: string, sessionId: string): string {
  return `/explore?${new URLSearchParams({ club, sessions: sessionId }).toString()}`;
}

/** The club with the most shots; a tie goes to the club first in the bag. */
export function mostUsedClub(shots: readonly { club: string }[]): string | null {
  const counts = new Map<string, number>();
  for (const s of shots) counts.set(s.club, (counts.get(s.club) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || compareClubs(a[0], b[0]));
  return ranked[0]?.[0] ?? null;
}
