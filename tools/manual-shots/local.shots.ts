// The Mac app's screens for docs/manual.md, from the three sample sessions on a fresh data folder.
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { FIXTURES, importInto, signIn } from '../../e2e-local/helpers';

const OUT = resolve(import.meta.dirname, '../../docs/manual');
const snap = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage });

/** Scrolls so `target` sits just under the sticky nav. */
async function scrollToTop(page: Page, target: ReturnType<Page['locator']>) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -88));
}

/** Waits until the page has stopped fetching, so no spinner or half-drawn chart is captured. */
async function settled(page: Page) {
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('alert')).toHaveCount(0);
}

// Oldest first: a full bag, then irons and a hybrid, then driver only.
const SESSIONS = [
  { file: FIXTURES[2], name: 'Range session 1', date: '2022-09-05' },
  { file: FIXTURES[1], name: 'Range session 2', date: '2022-09-12' },
  { file: FIXTURES[0], name: 'Range session 3', date: '2022-09-19' },
] as const;

/** The import page with its file staged, without a focus ring on the last field filled in. */
async function importShot(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await snap(page, 'import', true);
}

test('Mac app screens', async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page);

  for (const [i, s] of SESSIONS.entries()) {
    await importInto(page, [s.file], { newName: s.name, date: s.date }, i === 0 ? () => importShot(page) : undefined);
    if (i === 0) await snap(page, 'import-result');
  }

  await page.goto('/#/sessions');
  await expect(page.getByRole('heading', { level: 1, name: 'Sessions' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Range session 1', exact: true })).toBeVisible();
  await settled(page);
  await snap(page, 'library');

  await page.getByRole('link', { name: 'Range session 1', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Range session 1' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /^Averages/ })).toBeVisible();
  await page.locator('tr[data-shot-id]').nth(3).click(); // a selected shot shows its card and the Inspector link
  await expect(page.getByRole('link', { name: 'Open shot inspector →' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await settled(page);
  await snap(page, 'overview');
  await scrollToTop(page, page.getByRole('heading', { name: /^Landing dispersion/ }));
  await snap(page, 'overview-charts');

  await page.getByRole('button', { name: 'Edit shots' }).click();
  await expect(page.getByRole('switch').first()).toBeVisible();
  await scrollToTop(page, page.getByText('Editing shots', { exact: true }));
  await snap(page, 'edit-shots');
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('link', { name: 'Open shot inspector →' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Shot \d+ · / })).toBeVisible();
  await expect(page.getByText('Ball data', { exact: true })).toBeVisible();
  await expect(page.locator('canvas').first()).toBeVisible();
  await settled(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500); // let the 3D views draw their first frame
  await snap(page, 'inspector');

  const club = page.locator('.club-data');
  await club.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await club.screenshot({ path: resolve(OUT, 'inspector-club.png') });
  await page.getByRole('tab', { name: 'Face impact' }).click();
  await expect(page.getByRole('tab', { name: 'Face impact' })).toHaveAttribute('aria-selected', 'true');
  await club.screenshot({ path: resolve(OUT, 'inspector-face.png') });

  await page.getByRole('link', { name: 'Progression', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Progression' })).toBeVisible();
  await settled(page);
  await snap(page, 'progression');

  await page.getByRole('link', { name: 'Compare', exact: true }).click();
  for (const [slot, index] of [['A', 1], ['B', 5]] as const) {
    await page.getByRole('button', { name: 'Choose shot…' }).first().click();
    const dialog = page.getByRole('dialog', { name: `Choose shot ${slot}` });
    const shot = dialog.getByLabel('Shot', { exact: true });
    await expect(shot.getByRole('option')).not.toHaveCount(1);
    await shot.selectOption({ index });
    await dialog.getByRole('button', { name: 'Choose' }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.getByRole('heading', { name: 'Face impact' })).toBeVisible();
  await settled(page);
  await snap(page, 'compare');

  await page.getByRole('link', { name: 'Gapping', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gapping' })).toBeVisible();
  await expect(page.getByRole('table').first()).toBeVisible();
  await settled(page);
  await snap(page, 'gapping');
  await page.getByRole('table').first().screenshot({ path: resolve(OUT, 'gapping-table.png') });

  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Explore' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Club and strike' })).toBeVisible();
  await settled(page);
  await snap(page, 'explore-plot');

  await page.getByRole('button', { name: 'Matrix', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Matrix', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await settled(page);
  await snap(page, 'explore-matrix');
});
