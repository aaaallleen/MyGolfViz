import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from 'vitest';

// This file sits in apps/web/src.
const SRC = __dirname;

/** Source files outside local/, tests left out. */
function sharedFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return dir === SRC && e.name === 'local' ? [] : sharedFiles(path);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.(ts|tsx)$/.test(e.name) ? [path] : [];
  });
}

// The public build must carry no local (Mac app) code. A static import from local/ in a shared module pulls it in
// unless the bundler happens to tree-shake it; type-only imports are erased, and lazy import() is gated by mode.
test('shared modules never statically import from local/', () => {
  const offenders = sharedFiles(SRC).flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']*\/local\/[^']*)'/gm)]
      .map((m) => `${relative(SRC, f)} imports ${m[1]}`));
  expect(offenders).toEqual([]);
});
