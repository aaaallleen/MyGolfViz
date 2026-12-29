import { EventEmitter } from 'node:events';
import { describe, expect, test } from 'vitest';
import { apiProxy, tokenAllowed } from './devProxy';

describe('tokenAllowed', () => {
  test("no Origin, or the dev server's own, may carry the token", () => {
    expect(tokenAllowed({ host: 'localhost:5173' })).toBe(true);
    expect(tokenAllowed({ host: 'localhost:5173', origin: 'http://localhost:5173' })).toBe(true);
    expect(tokenAllowed({ host: 'localhost:5173', origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin' })).toBe(true);
  });

  test('another Origin never gets it', () => {
    expect(tokenAllowed({ host: 'localhost:5173', origin: 'https://evil.example' })).toBe(false);
    expect(tokenAllowed({ host: 'localhost:5173', origin: 'http://localhost:5174' })).toBe(false);
    expect(tokenAllowed({ host: 'localhost:5173', origin: 'null' })).toBe(false);
    expect(tokenAllowed({ origin: 'http://localhost:5173' })).toBe(false);
  });

  test('a cross-site request with no Origin (an image or a no-cors GET) never gets it', () => {
    expect(tokenAllowed({ host: 'localhost:5173', 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(tokenAllowed({ host: 'localhost:5173', 'sec-fetch-site': 'same-site' })).toBe(false);
  });
});

describe('apiProxy', () => {
  const run = (token: string | undefined, headers: Record<string, string>) => {
    const proxy = new EventEmitter();
    const config = apiProxy(token, 8765);
    config.configure?.(proxy as never, config as never);
    const set: Record<string, string> = {};
    proxy.emit('proxyReq', { setHeader: (k: string, v: string) => { set[k] = v; } }, { headers });
    return { config, set };
  };

  test('targets the backend port and adds the token only where allowed', () => {
    expect(run('dev', {}).config.target).toBe('http://127.0.0.1:8765');
    expect(run('dev', { host: 'localhost:5173' }).set).toEqual({ 'X-MyGolfViz-Token': 'dev' });
    expect(run('dev', { host: 'localhost:5173', origin: 'https://evil.example' }).set).toEqual({});
    expect(run(undefined, { host: 'localhost:5173' }).set).toEqual({});
  });
});
