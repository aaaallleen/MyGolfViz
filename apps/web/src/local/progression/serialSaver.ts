export interface SaveOutcome<T> {
  onSaved?(value: T): void;
  /** Called only when nothing newer is waiting: a newer save supersedes this one, and only its outcome counts. */
  onFailed?(value: T): void;
}

/**
 * One save in flight at a time, so the server keeps the newest value: a value given while a save is in flight waits,
 * and only the newest waiting one is sent once it ends.
 */
export function serialSaver<T>(send: (value: T) => Promise<unknown>, outcome: SaveOutcome<T>): (value: T) => void {
  let inFlight = false;
  let queued: { value: T } | null = null;
  const run = (value: T) => {
    inFlight = true;
    let sent: Promise<unknown>;
    try { sent = send(value); } catch (e) { sent = Promise.reject(e); }
    sent
      .then(() => outcome.onSaved?.(value), () => { if (!queued) outcome.onFailed?.(value); })
      .finally(() => {
        const next = queued;
        queued = null;
        if (next) run(next.value);
        else inFlight = false;
      });
  };
  return (value: T) => {
    if (inFlight) queued = { value };
    else run(value);
  };
}
