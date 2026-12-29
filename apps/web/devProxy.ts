import type { ProxyOptions } from 'vite';

type Headers = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Whether a request to the dev server may carry the token on to the backend: one with no Origin, or with the dev
 * server's own. A page on another site can make the browser send requests here; they never get the token. A browser
 * that says the request is cross-site or same-site (an image, a no-cors GET with no Origin) doesn't either.
 */
export function tokenAllowed(headers: Headers): boolean {
  const site = one(headers['sec-fetch-site']);
  if (site !== undefined && site !== 'same-origin' && site !== 'none') return false;
  const origin = one(headers.origin);
  if (origin === undefined) return true;
  const host = one(headers.host)?.toLowerCase();
  if (!host) return false;
  try {
    const u = new URL(origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.host === host;
  } catch {
    return false;
  }
}

/** The dev server's `/api` proxy to the backend on 127.0.0.1:`port`, adding `token` where `tokenAllowed` says. */
export function apiProxy(token: string | undefined, port: string | number): ProxyOptions {
  return {
    target: `http://127.0.0.1:${port}`,
    changeOrigin: true,
    configure: (proxy) => {
      if (!token) return;
      proxy.on('proxyReq', (proxyReq, req) => {
        if (tokenAllowed(req.headers)) proxyReq.setHeader('X-MyGolfViz-Token', token);
      });
    },
  };
}
