import { expect, test } from '@playwright/test';
import { finish, loadSample, logSet, nav } from './helpers';

const FRIDAY = new Date('2026-12-25T10:00:00+01:00');

test('Home sigue el plan, respeta descansos y da prioridad a lo asignado', async ({ page }) => {
  await page.clock.install({ time: FRIDAY });
  await loadSample(page);
  const main = page.getByRole('main');
  await expect(main).toContainText('Next in your plan');
  await expect(page.getByRole('button', { name: 'Friday 25 December, DÍA 1 planned' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saturday 26 December, Rest' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sunday 27 December, DÍA 2 planned' })).toBeVisible();

  // Asignar otra rutina a hoy.
  await page.getByRole('button', { name: 'Change this day' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^DÍA 3/ }).click();
  await expect(main).toContainText('Assigned to this day');
  await expect(page.getByRole('button', { name: 'Friday 25 December, DÍA 3 planned' })).toBeVisible();

  // Descanso explícito.
  await page.getByRole('button', { name: 'Change this day' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Rest' }).click();
  await expect(page.getByRole('button', { name: 'Start workout' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Friday 25 December, Rest' })).toBeVisible();

  // Volver al plan, entrenar y comprobar los días siguientes.
  await page.getByRole('button', { name: 'Change this day' }).click();
  await page.getByRole('button', { name: 'Follow the plan' }).click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await logSet(page, 'Press banca', 1, '60', '10');
  await finish(page);
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(page.getByRole('button', { name: 'Friday 25 December, DÍA 1 done' })).toBeVisible();

  await page.clock.setSystemTime(new Date('2026-12-26T10:00:00+01:00'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Saturday 26 December, Rest' })).toHaveAttribute('aria-current', 'date');
  await page.clock.setSystemTime(new Date('2026-12-29T10:00:00+01:00'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
  await expect(main).toContainText('DÍA 2');

  // Iniciar otra rutina a mano desde Gym.
  await nav(page, 'Gym').click();
  await page.getByRole('button', { name: 'Start DÍA 3' }).click();
  await expect(page.getByRole('heading', { name: 'DÍA 3' })).toBeVisible();
});

test('crea un plan de dos semanas', async ({ page }) => {
  await loadSample(page);
  await page.goto('/gym/plan');
  await page.getByRole('button', { name: 'New plan' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Dos semanas');
  await page.getByRole('button', { name: 'Create plan' }).click();
  await page.getByRole('button', { name: 'Add days' }).click();
  const sheet = page.getByRole('dialog');
  for (const day of ['DÍA 1', 'Rest', 'DÍA 2', 'Rest', 'DÍA 3', 'Rest', 'Rest', 'DÍA 2', 'Rest', 'DÍA 1', 'Rest', 'DÍA 3', 'Rest', 'Rest']) {
    await sheet.getByRole('button', { name: `Add ${day}`, exact: true }).click();
  }
  await sheet.getByRole('button', { name: 'Done, 14 days' }).click();
  await page.getByRole('button', { name: 'Use this plan' }).click();
  await expect(page.getByText('In use')).toBeVisible();
  await expect(page.getByText('14 days, then it starts over')).toBeVisible();
});
