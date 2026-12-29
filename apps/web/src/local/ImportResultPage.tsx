import { Link, Navigate, useLocation } from 'react-router';
import type { ImportResponse } from './api';
import type { ImportDestinationValue } from './ImportDestination';

const REASONS: Record<string, string> = {
  in_other_session: 'Also in another session — not imported',
  storage_error: "Couldn't save this file",
};
const reasonText = (reason: string | null | undefined) => (reason ? REASONS[reason] : undefined) ?? 'Not a valid FlightScope export';

export function ImportResultPage() {
  const state = useLocation().state as (ImportResponse & { dest?: ImportDestinationValue }) | null;
  if (!state || !Array.isArray(state.results)) return <Navigate to="/sessions" replace />;
  const { session, results } = state;
  const added = results.filter((r) => r.status === 'imported');
  const shotsAdded = added.reduce((n, r) => n + (r.shotCount ?? 0), 0);
  const skipped = results.filter((r) => r.status === 'skipped_duplicate').length;
  const invalid = results.filter((r) => r.status === 'invalid').length;
  // A new session that got no file isn't kept (no session); either way the files are still staged to try again.
  const nothing = added.length === 0;
  if (!session && !nothing) return <Navigate to="/sessions" replace />;
  return (
    <div className="import-result">
      <h1>{nothing ? 'Nothing was imported' : `Imported into “${session!.name}”`}</h1>
      {!nothing && <p>{`${added.length} files added · ${shotsAdded} shots added · ${skipped} skipped · ${invalid} not imported`}</p>}
      <ul className="import-result__files" aria-label="Files">
        {results.map((r) => (
          <li key={r.field}>
            <span className="import-result__name">{r.name}</span>
            {r.status === 'imported' && <span>{`Imported · ${r.shotCount ?? 0} shots`}</span>}
            {r.status === 'skipped_duplicate' && <span>Skipped · already in this session</span>}
            {r.status === 'invalid' && <span>{reasonText(r.reason)}</span>}
            {r.warnings.length > 0 && <span>{`${r.warnings.length} ${r.warnings.length === 1 ? 'warning' : 'warnings'}`}</span>}
          </li>
        ))}
      </ul>
      <div className="import-result__actions">
        {nothing && (
          <Link className="fsa-btn fsa-touch fsa-btn--primary" to="/import" state={state.dest ? { dest: state.dest } : undefined}>
            Back to the files
          </Link>
        )}
        {session && (
          <Link className={`fsa-btn fsa-touch fsa-btn--${nothing ? 'secondary' : 'primary'}`} to={`/sessions/${session.id}`}>Open session</Link>
        )}
        {/* More files after an import usually belong to a new session (the session page's own button adds to that session). */}
        {!nothing && <Link className="fsa-btn fsa-touch fsa-btn--secondary" to="/import">Load more files</Link>}
      </div>
    </div>
  );
}
