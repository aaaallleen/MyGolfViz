// The Explore tab against the real backend: the default slice view for one club across two sessions, picking shots
// (click and drag) and opening them in Compare, excluding and including a shot from the dot menu, opening a shot in
// the Shot Inspector from the keyboard, the session Overview's link, the tab's memory, and the problem matrices. The
// database is shared by every spec in the run, so this file uses its own club, session names and dates (2034-02,
// later than any other spec), and its tests run in order on the sessions the first one imports.
import { expect, test, type Page } from '@playwright/test';
import { cspViolations, FIXTURES, importInto, signIn, trackCspViolations, withClub } from './helpers';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await trackCspViolations(page);
});

test.afterEach(async ({ page }) => {
  expect(cspViolations(page)).toEqual([]);
});

const CLUB = 'E2E Explore Driver';
const LATER = 'Explore Later';
const EARLIER = 'Explore Earlier';
// From the two exports: 91 + 16 shots, 89 + 14 with both face to path and spin axis.
const ALL_BOTH = '103 of 107 shots have both';

const plot = (page: Page) => page.getByRole('group', { name: /^Face to path against Spin axis/ });
const dots = (page: Page) => plot(page).locator('circle[data-shot-id]');
const basis = (page: Page) => page.locator('.explore-numbers__basis');
const pickedIds = (page: Page) => plot(page).locator('circle[data-picked="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-shot-id')!));
const apiOk = (page: Page, method: string, path: RegExp) =>
  page.waitForResponse((r) => r.request().method() === method && path.test(new URL(r.url()).pathname) && r.ok());

/** The Explore tab, on this spec's club. */
async function openExplore(page: Page) {
  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Explore' })).toBeVisible();
  await page.getByLabel('Club', { exact: true }).selectOption(CLUB);
  await expect(page.getByText(ALL_BOTH)).toBeVisible();
}

/** The leftmost and rightmost dots, which are least likely to sit under another dot. */
async function endDots(page: Page) {
  const xs = await dots(page).evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-shot-id')!, cx: Number(e.getAttribute('cx')) })));
  xs.sort((a, b) => a.cx - b.cx);
  return { left: xs[0]!.id, right: xs[xs.length - 1]!.id };
}
const dot = (page: Page, id: string) => plot(page).locator(`circle[data-shot-id="${id}"]`);

test('the Explore tab opens on slice diagnosis with r, a trend line and both list sections', async ({ page }) => {
  await signIn(page);
  await importInto(page, [withClub(FIXTURES[2], CLUB, 'Explore1.csv')], { newName: LATER, date: '2034-02-02' });
  await importInto(page, [withClub(FIXTURES[0], CLUB, 'Explore2.csv')], { newName: EARLIER, date: '2034-02-01' });

  await openExplore(page);
  await expect(page.getByLabel('Preset', { exact: true }).locator('option:checked')).toHaveText('Slice diagnosis');
  await expect(page.getByText(/^r = \+[01]\.\d\d · (strong|moderate)$/)).toBeVisible();
  await expect(dots(page)).toHaveCount(103);
  await expect(plot(page).locator('[data-role="trend"]')).toHaveCount(1);
  const list = page.getByRole('region', { name: 'What moves with Spin axis' });
  await expect(list.getByRole('heading', { level: 3 })).toHaveText(['Club and strike', 'Ball flight']);
  await expect(basis(page)).toHaveText('All 103 shots');
});

test('click two dots and open them in Compare, first picked as A', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  const { left, right } = await endDots(page);
  await dot(page, left).click();
  await expect(basis(page)).toHaveText('Picked 1 of 103');
  const [first] = await pickedIds(page);
  await dot(page, right).click();
  await expect(basis(page)).toHaveText('Picked 2 of 103');
  const second = (await pickedIds(page)).find((id) => id !== first)!;

  await page.getByRole('link', { name: 'Open in Compare' }).click();
  await expect(page).toHaveURL(new RegExp(`#/compare\\?a=${first}&b=${second}$`));
  await expect(page.getByText(new RegExp(`^A · ${CLUB} · Shot \\d+ · `))).toBeVisible();
  await expect(page.getByText(new RegExp(`^B · ${CLUB} · Shot \\d+ · `))).toBeVisible();
});

test('drag a box to pick, Shift-drag to add, Clear to unpick', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  const area = (await plot(page).locator('[data-role="plot-area"]').boundingBox())!;
  const drag = async (x0: number, y0: number, x1: number, y1: number) => {
    await page.mouse.move(area.x + area.width * x0, area.y + area.height * y0);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * x1, area.y + area.height * y1, { steps: 6 });
    await page.mouse.up();
  };
  await drag(0.01, 0.01, 0.5, 0.99);
  await expect(basis(page)).toHaveText(/^Picked \d+ of 103$/);
  const firstBox = (await pickedIds(page)).length;
  expect(firstBox).toBeGreaterThan(0);

  await page.keyboard.down('Shift');
  await drag(0.99, 0.01, 0.5, 0.99);
  await page.keyboard.up('Shift');
  await expect.poll(async () => (await pickedIds(page)).length).toBeGreaterThan(firstBox);

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(basis(page)).toHaveText('All 103 shots');
});

test('exclude a shot from its menu, and include it again', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  await page.getByRole('button', { name: 'Stock shots only' }).click();
  await expect(page.getByText(ALL_BOTH)).toBeVisible();
  const { left } = await endDots(page);

  await dot(page, left).click({ button: 'right' });
  const saved = apiOk(page, 'PATCH', /\/exclusions$/);
  await page.getByRole('menuitem', { name: 'Exclude shot' }).click();
  await saved;
  await expect(page.getByText('102 of 106 shots have both')).toBeVisible();
  await expect(dot(page, left)).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('102 of 106 shots have both')).toBeVisible();

  await page.getByRole('button', { name: 'All shots' }).click();
  await expect(page.getByText(ALL_BOTH)).toBeVisible();
  await expect(dot(page, left)).toHaveAttribute('data-excluded', 'true');
  await dot(page, left).click({ button: 'right' });
  const restored = apiOk(page, 'PATCH', /\/exclusions$/);
  await page.getByRole('menuitem', { name: 'Include shot' }).click();
  await restored;
  await expect(dot(page, left)).not.toHaveAttribute('data-excluded');
  await page.getByRole('button', { name: 'Stock shots only' }).click();
  await expect(page.getByText(ALL_BOTH)).toBeVisible();
});

test('from the keyboard: Shift+F10 on a dot, then Open in Shot Inspector', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  const { left } = await endDots(page);
  await dot(page, left).focus();
  const label = (await dot(page, left).getAttribute('aria-label'))!;
  const number = /^Shot (\d+),/.exec(label)![1];
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: 'Open in Shot Inspector' }).click();
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^Shot ${number} · `) })).toBeVisible();
  await expect(page).toHaveURL(/#\/sessions\/[^/?]+\/inspect$/);
});

test('picking from the keyboard keeps focus on the dot', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  const { left } = await endDots(page);
  await dot(page, left).focus();
  await page.keyboard.press('Enter');
  await expect(basis(page)).toHaveText('Picked 1 of 103');
  await expect(dot(page, left)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(basis(page)).toHaveText('Picked 2 of 103');
  await page.keyboard.press('Space');
  await expect(basis(page)).toHaveText('Picked 1 of 103');
});

test('a session Overview opens Explore on that session', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: LATER, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: LATER })).toBeVisible();
  await page.getByRole('link', { name: 'Explore this session' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Explore' })).toBeVisible();
  await expect(page.getByText('89 of 91 shots have both')).toBeVisible();
  await expect(page.getByLabel('Sessions', { exact: true }).locator('option:checked')).toHaveText('Choose…');
});

test('the Explore tab reopens the last view', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  await page.getByLabel('Y', { exact: true }).selectOption('carry');
  await expect(page).toHaveURL(/[?&]y=carry(&|$)/);
  const url = page.url();

  await page.getByRole('link', { name: 'Sessions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sessions', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByLabel('Y', { exact: true })).toHaveValue('carry');
});

const matrix = (page: Page, name = 'Direction') => page.getByRole('table', { name });

test('the Matrix opens on Direction; a Compression cell opens its pair in the plot', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  await page.getByRole('button', { name: 'Matrix', exact: true }).click();
  await expect(page).toHaveURL(/[?&]show=matrix(&|$)/);
  await expect(matrix(page)).toBeVisible();
  await expect(page.getByLabel('Y', { exact: true })).toHaveCount(0);
  await expect(page.locator('.explore-matrix__basis')).toHaveCount(0);
  await expect(matrix(page).getByRole('button', {
    name: /^Face to path and Spin axis: r \+[01]\.\d\d, (strong|moderate), ρ [+−]?[01]\.\d\d, 103 shots, key relationship, Slice\/draw diagnosis, shown in the plot$/,
  })).toBeVisible();

  await page.getByRole('button', { name: 'Compression', exact: true }).click();
  await expect(page).toHaveURL(/[?&]problem=compression(&|$)/);
  await matrix(page, 'Compression').getByRole('button', { name: /^Dynamic loft and Smash factor:/ }).click();
  await expect(page).toHaveURL(/[?&]x=dynamicLoft&y=smash(&|$)/);
  await expect(page).toHaveURL(/[?&]problem=compression(&|$)/);
  await expect(page).not.toHaveURL(/show=matrix/);
  await expect(page.getByLabel('Preset', { exact: true }).locator('option:checked')).toHaveText('Iron compression');
});

test('from the keyboard: move through the matrix with the arrows, Enter opens the pair', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  await page.getByRole('button', { name: 'Matrix', exact: true }).click();
  await matrix(page).getByRole('button', { name: /^Face to target and Launch H:/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(matrix(page).getByRole('button', { name: /^Face to path and Launch H:/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(matrix(page).getByRole('button', { name: /^Face to path and Spin axis:/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/[?&]x=ftp&y=spinAxis(&|$)/);
  await expect(page.getByLabel('X', { exact: true })).toHaveValue('ftp');
});

test('the Explore tab reopens the matrix, on the same problem', async ({ page }) => {
  await signIn(page);
  await openExplore(page);
  await page.getByRole('button', { name: 'Matrix', exact: true }).click();
  await page.getByRole('button', { name: 'Trajectory', exact: true }).click();
  await expect(matrix(page, 'Trajectory')).toBeVisible();
  await page.getByRole('link', { name: 'Sessions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sessions', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(page).toHaveURL(/[?&]show=matrix(&|$)/);
  await expect(page).toHaveURL(/[?&]problem=trajectory(&|$)/);
  await expect(matrix(page, 'Trajectory')).toBeVisible();
});
