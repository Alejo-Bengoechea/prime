import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loadSample, logSet, nav, startFromRoutine } from './helpers';

const SECTIONS = ['Home', 'Gym', 'Food', 'Progress', 'Goals'];

async function expectNoOverflow(page: Page, where: string) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, `desborde horizontal en ${where}`).toBeLessThanOrEqual(0);
}

async function expectAccessible(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`), where).toEqual([]);
}

test('las cinco pestañas están siempre a la vista', async ({ page, isMobile }) => {
  await page.goto('/');
  for (const name of SECTIONS) {
    await nav(page, name).click();
    await expect(nav(page, name)).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const box = (await nav(page, name).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    if (isMobile) expect(box.y + box.height).toBeGreaterThan(780);
    else expect(box.x + box.width).toBeLessThan(100);
  }
  for (const name of ['Food', 'Progress', 'Goals']) {
    await nav(page, name).click();
    await expect(page.getByRole('main')).toContainText("isn't built yet");
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
  }
});

for (const path of ['/', '/gym', '/gym/plan', '/gym/exercises', '/gym/history', '/food', '/settings']) {
  test(`${path} no desborda y es accesible`, async ({ page }) => {
    await loadSample(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoOverflow(page, path);
    await expectAccessible(page, path);
  });
}

test('rutina, sesión y formulario no desbordan y son accesibles', async ({ page }) => {
  await loadSample(page);
  await page.goto('/gym');
  await page.getByRole('link', { name: 'DÍA 1' }).click();
  await expect(page.getByTestId('routine-exercise').first()).toBeVisible();
  await expectNoOverflow(page, 'rutina');
  await expectAccessible(page, 'rutina');

  await startFromRoutine(page);
  await logSet(page, 'Press banca', 1, '102.5', '12');
  await expect(page.getByRole('button', { name: /^Repeat/ })).toBeVisible();
  await expectNoOverflow(page, 'sesión');
  await expectAccessible(page, 'sesión');

  await page.getByRole('button', { name: 'Add exercises' }).click();
  await page.getByRole('button', { name: 'New exercise' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await expectAccessible(page, 'formulario');
});

test('el color elegido se aplica y se conserva', async ({ page }) => {
  await page.goto('/settings');
  const accent = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent-fill'));
  const seen = new Set<string>();
  for (const name of ['Cobalt', 'Mint', 'Coral', 'Honey', 'Lime']) {
    await page.getByText(name, { exact: true }).click();
    await expect(page.getByRole('radio', { name })).toBeChecked();
    await expect.poll(accent).not.toBe([...seen].at(-1) ?? '');
    seen.add(await accent());
    await expectAccessible(page, name);
  }
  expect(seen.size).toBe(5);

  await page.getByText('Coral', { exact: true }).click();
  await expect.poll(accent).toBe('#ff7d68');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Coral' })).toBeChecked();
  expect(await accent()).toBe('#ff7d68');
});
