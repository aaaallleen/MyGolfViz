import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EmptyState } from '@fsa/ui';
import { InspectorPage, OverviewPage } from '../routes';
import { useWorkingSet } from '../state/store';
import { ApiError, getSession, getShots } from './api';
import { useOpenSession } from './OpenSession';
import { EmptySession } from './EmptySession';
import { sessionToWorkingSet } from './sessionToWorkingSet';

export function SessionRoute({ page }: { page: 'overview' | 'inspect' }) {
  const { id = '' } = useParams();
  const ws = useWorkingSet();
  const { sessionId, loadSession, reveal } = ws;
  // `?shot=<id>` opens the page on that shot (the Explore page's "Open in Shot Inspector").
  const [search, setSearch] = useSearchParams();
  const shotParam = search.get('shot');
  const { open, setOpen } = useOpenSession();
  const openId = open?.session.id;
  const [failure, setFailure] = useState<{ id: string; notFound: boolean } | null>(null);

  useEffect(() => {
    // Load when the store or the files panel's rows don't hold this session yet (fresh page load, or the store was filled elsewhere).
    if (sessionId === id && openId === id) return;
    let cancelled = false;
    Promise.all([getSession(id), getShots(id)]).then(
      ([{ session, imports }, shots]) => {
        if (cancelled) return;
        setFailure(null);
        setOpen({ session, imports });
        loadSession({ sessionId: id, ...sessionToWorkingSet(session, imports, shots), keepView: false });
      },
      (e: unknown) => {
        if (!cancelled) setFailure({ id, notFound: e instanceof ApiError && e.status === 404 });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id, sessionId, openId, loadSession, setOpen]);

  const ready = sessionId === id && openId === id;
  useEffect(() => {
    if (!ready || shotParam === null) return;
    reveal(shotParam);
    // Leave the URL as the plain page, so a reload or Back doesn't pick the shot again.
    setSearch((cur) => {
      const next = new URLSearchParams(cur);
      next.delete('shot');
      return next;
    }, { replace: true });
    // Once per shot param: `reveal` and `setSearch` change identity on every store or URL change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, shotParam]);

  if (!ready) {
    if (failure?.id === id) {
      const back = <Link to="/sessions">Sessions</Link>;
      return failure.notFound ? (
        <EmptyState title="Session not found" body="It may have been deleted." action={back} />
      ) : (
        <EmptyState title="Couldn't open this session" body="Try again from the Sessions list." action={back} />
      );
    }
    return <p role="status">Loading session…</p>;
  }
  const empty = !ws.workingSet || ws.workingSet.shots.length === 0;
  return empty ? <EmptySession /> : page === 'overview' ? <OverviewPage /> : <InspectorPage />;
}
