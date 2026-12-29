// The browser viewer's screens for docs/manual.md, from the three sample sessions.
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES } from '../../e2e/helpers';

const OUT = resolve(import.meta.dirname, '../../docs/manual');

test('browser viewer screens', async ({ page }) => {
  await page.goto('./#/load');
  await page.getByLabel('Load Session CSV', { exact: true }).setInputFiles(FIXTURES);
  await expect(page.getByRole('button', { name: 'Analyze files' })).toBeEnabled();
  await page.screenshot({ path: resolve(OUT, 'viewer-load.png'), fullPage: true });

  await page.getByRole('button', { name: 'Analyze files' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^Averages/ })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: resolve(OUT, 'viewer-overview.png') });
});
