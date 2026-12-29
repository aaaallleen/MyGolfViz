import { describe, expect, test, vi } from 'vitest';
import { serialSaver } from './serialSaver';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('serialSaver', () => {
  test('sends at once when idle, and reports the save', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const onSaved = vi.fn();
    const save = serialSaver(send, { onSaved });
    save('a');
    expect(send).toHaveBeenCalledWith('a');
    await settle();
    expect(onSaved).toHaveBeenCalledWith('a');
  });

  test('one save in flight; values given meanwhile are sent once, the newest, after it', async () => {
    const first = deferred();
    const send = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const save = serialSaver(send, {});
    save('a'); save('b'); save('c');
    expect(send.mock.calls).toEqual([['a']]);
    first.resolve();
    await settle();
    expect(send.mock.calls).toEqual([['a'], ['c']]);
    save('d');
    expect(send.mock.calls).toEqual([['a'], ['c'], ['d']]);
  });

  test('a failure is reported only when nothing newer is waiting', async () => {
    const first = deferred(), second = deferred();
    const send = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const onFailed = vi.fn();
    const save = serialSaver(send, { onFailed });
    save('a'); save('b');
    first.reject(new Error('down'));
    await settle();
    expect(onFailed).not.toHaveBeenCalled();
    second.reject(new Error('down'));
    await settle();
    expect(onFailed).toHaveBeenCalledExactlyOnceWith('b');
  });

  test('a send that throws counts as a failed save, and the next save still goes out', async () => {
    const send = vi.fn().mockImplementationOnce(() => { throw new Error('boom'); }).mockResolvedValue(undefined);
    const onFailed = vi.fn();
    const save = serialSaver(send, { onFailed });
    save('a');
    await settle();
    expect(onFailed).toHaveBeenCalledWith('a');
    save('b');
    expect(send).toHaveBeenLastCalledWith('b');
  });
});
