import { expect, test } from '@playwright/test';
import {
  addExisting, createAndAdd, createRoutine, finish, kilos, loadSample, logSet, nav, readTable, reps, startFromRoutine, tick,
} from './helpers';

test('una serie vacía al crear, sugerencias por posición en otra rutina', async ({ page }) => {
  await createRoutine(page, 'DÍA 1');
  await createAndAdd(page, 'Press banca');

  const row = page.getByTestId('routine-exercise');
  await expect(row.getByTestId('set-row')).toHaveCount(1);
  await expect(kilos(page, 'Press banca', 1)).toHaveValue('');
  await expect(kilos(page, 'Press banca', 1)).toHaveAttribute('placeholder', '');
  await expect(reps(page, 'Press banca', 1)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Remove last set of Press banca' })).toBeDisabled();

  await startFromRoutine(page);
  await logSet(page, 'Press banca', 1, '60', '10');
  await page.getByRole('button', { name: 'Add set to Press banca' }).click();
  await logSet(page, 'Press banca', 2, '62,5', '8');
  await page.getByRole('button', { name: 'Add set to Press banca' }).click();
  await logSet(page, 'Press banca', 3, '65.25', '6');
  await finish(page);
  await expect(page.getByTestId('history-exercise')).toContainText('62.5 kg × 8 reps');
  await expect(page.getByTestId('history-exercise')).toContainText('65.25 kg × 6 reps');

  await createRoutine(page, 'DÍA 2');
  await addExisting(page, 'Press banca');
  await expect(row.getByTestId('set-row')).toHaveCount(1);
  await expect(row).toContainText('DÍA 1');
  await expect(row).toContainText('60 × 10');
  await expect(kilos(page, 'Press banca', 1)).toHaveAttribute('placeholder', '60');
  await expect(reps(page, 'Press banca', 1)).toHaveAttribute('placeholder', '10');

  await page.getByRole('button', { name: 'Add set to Press banca' }).click();
  await expect(row.getByTestId('set-row')).toHaveCount(2);
  await expect(kilos(page, 'Press banca', 2)).toHaveAttribute('placeholder', '62.5');
  await expect(reps(page, 'Press banca', 2)).toHaveAttribute('placeholder', '8');

  // Repetir lo de la última vez: un toque por serie.
  await startFromRoutine(page);
  await expect(page.getByTestId('set-row')).toHaveCount(2);
  await expect(tick(page, 'Press banca', 1)).not.toBeChecked();
  await tick(page, 'Press banca', 1).click();
  await expect(kilos(page, 'Press banca', 1)).toHaveValue('60');
  await expect(page.getByText('1 of 2 sets')).toBeVisible();
});

test('peso corporal y lastre se registran por separado', async ({ page }) => {
  await createRoutine(page, 'DÍA 1');
  await createAndAdd(page, 'Fondos', 'Reps only');
  await createAndAdd(page, 'Fondos lastrados', 'Reps and added weight');
  await startFromRoutine(page);

  await expect(kilos(page, 'Fondos', 1)).toHaveCount(0);
  await reps(page, 'Fondos', 1).fill('15');
  await tick(page, 'Fondos', 1).click();
  await kilos(page, 'Fondos lastrados', 1, 'added kilos').fill('12,5');
  await reps(page, 'Fondos lastrados', 1).fill('8');
  await tick(page, 'Fondos lastrados', 1).click();
  await expect(tick(page, 'Fondos lastrados', 1)).toBeChecked();
  await finish(page);

  const done = page.getByTestId('history-exercise');
  await expect(done.nth(0)).toContainText('15 reps');
  await expect(done.nth(0)).not.toContainText('kg');
  await expect(done.nth(1)).toContainText('+12.5 kg × 8 reps');

  // Con series registradas el tipo queda fijo.
  await page.goto('/gym/exercises');
  await page.getByRole('link', { name: /^Fondos lastrados/ }).click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByText('its type is fixed')).toBeVisible();
});

test('cambiar la rutina no altera el historial y el borrador no es referencia', async ({ page }) => {
  await createRoutine(page, 'DÍA 1');
  await createAndAdd(page, 'Press banca');
  await startFromRoutine(page);
  await logSet(page, 'Press banca', 1, '60', '10');
  await finish(page);
  const saved = await readTable(page, 'sessions');

  await page.goto('/gym');
  await page.getByRole('link', { name: 'DÍA 1' }).click();
  await page.getByLabel('Routine name').fill('PECHO');
  await page.getByLabel('Routine name').blur();
  await page.getByRole('button', { name: 'Add set to Press banca' }).click();
  await expect(page.getByTestId('set-row')).toHaveCount(2);
  expect(await readTable(page, 'sessions')).toEqual(saved);

  // Un borrador con otros números.
  await startFromRoutine(page);
  await logSet(page, 'Press banca', 1, '100', '1');
  await nav(page, 'Gym').click();
  await page.getByRole('link', { name: 'PECHO', exact: true }).click();
  await expect(kilos(page, 'Press banca', 1)).toHaveAttribute('placeholder', '60');

  // Descartar pide confirmación y no deja rastro.
  await page.getByRole('link', { name: /Return to workout/ }).click();
  await page.getByRole('button', { name: 'Discard workout' }).click();
  await page.getByRole('button', { name: 'Keep training' }).click();
  await expect(tick(page, 'Press banca', 1)).toBeChecked();
  await page.getByRole('button', { name: 'Discard workout' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard workout' }).click();
  await expect(page.getByRole('heading', { name: /Today/ })).toBeVisible();
  expect(await readTable(page, 'sessions')).toEqual(saved);
});

test('pulsar finalizar dos veces guarda una sola sesión', async ({ page }) => {
  await createRoutine(page, 'DÍA 1');
  await createAndAdd(page, 'Press banca');
  await startFromRoutine(page);
  await logSet(page, 'Press banca', 1, '60', '10');
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish workout' }).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page.getByRole('button', { name: 'Back to Home' })).toBeVisible();
  expect(await readTable(page, 'sessions')).toHaveLength(1);
});

test('edición completa durante la sesión', async ({ page }) => {
  await loadSample(page);
  await page.getByRole('button', { name: 'Start workout' }).click();

  // Sin datos no se completa: lleva al campo que falta.
  await tick(page, 'Press banca', 1).click();
  await expect(tick(page, 'Press banca', 1)).not.toBeChecked();
  await expect(kilos(page, 'Press banca', 1)).toBeFocused();

  await logSet(page, 'Press banca', 1, '60', '10');
  await page.getByRole('button', { name: 'Repeat 60 × 10 for Press banca' }).click();
  await expect(tick(page, 'Press banca', 2)).toBeChecked();
  await tick(page, 'Press banca', 2).click();
  await expect(tick(page, 'Press banca', 2)).not.toBeChecked();

  // Nota, cambio de ejercicio, añadir y quitar.
  await page.getByRole('button', { name: 'Press banca options' }).click();
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.getByLabel('Notes for Press banca').fill('Agarre cerrado');

  await page.getByRole('button', { name: 'Fondos lastrados options' }).click();
  await page.getByRole('button', { name: 'Swap for another exercise' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Fondos Chest/ }).click();
  await expect(page.getByTestId('session-exercise').nth(2)).toContainText('Fondos');
  await expect(kilos(page, 'Fondos', 1)).toHaveCount(0);

  await page.getByRole('button', { name: 'Elevaciones laterales options' }).click();
  await page.getByRole('button', { name: 'Remove exercise' }).click();
  await expect(page.getByTestId('session-exercise')).toHaveCount(4);
  await addExisting(page, 'Dominadas');
  await expect(page.getByTestId('session-exercise')).toHaveCount(5);

  await page.getByRole('button', { name: /exercises left/ }).click();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(5);
  await page.getByRole('button', { name: 'Close' }).click();

  await page.reload();
  await expect(page.getByLabel('Notes for Press banca')).toHaveValue('Agarre cerrado');
  await expect(tick(page, 'Press banca', 1)).toBeChecked();
  await finish(page);
  await expect(page.getByText('Agarre cerrado')).toBeVisible();
});

test('duplicar, reordenar y archivar rutinas', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Gym').click();
  await page.getByRole('link', { name: 'DÍA 1' }).click();
  await page.getByRole('button', { name: 'Routine options' }).click();
  await page.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'DÍA 1 (2)' })).toBeAttached();

  await nav(page, 'Gym').click();
  await page.getByRole('button', { name: 'Reorder' }).click();
  const handle = page.getByRole('button', { name: 'Move DÍA 1', exact: true });
  const target = page.getByRole('button', { name: 'Move DÍA 2', exact: true });
  await handle.click({ trial: true }); // espera a que la hoja deje de moverse
  const [from, to] = [(await handle.boundingBox())!, (await target.boundingBox())!];
  await page.mouse.move(from.x + 22, from.y + 22);
  await page.mouse.down();
  // Un gesto real dura varios fotogramas; la lista se reordena en cada uno.
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(from.x + 22, from.y + 22 + ((to.y - from.y + 8) * i) / 8);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveText(['DÍA 2', 'DÍA 1', 'DÍA 3', 'DÍA 1 (2)']);
  await page.getByRole('button', { name: 'Close' }).click();
  const names = page.getByRole('main').getByRole('listitem').getByRole('link');
  await expect(names).toHaveText(['DÍA 2', 'DÍA 1', 'DÍA 3', 'DÍA 1 (2)']);

  await names.nth(3).click();
  await page.getByRole('button', { name: 'Routine options' }).click();
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(names).toHaveCount(3);
  await page.getByRole('button', { name: 'Restore DÍA 1 (2)' }).click();
  await expect(names).toHaveCount(4);
});

test('carga un GIF y lo muestra tras recargar', async ({ page }) => {
  const gif = Buffer.from('R0lGODlhAgACAPAAAMjxPAAAACH5BAAAAAAALAAAAAACAAIAAAIChFEAOw==', 'base64');
  await page.goto('/gym/exercises');
  await page.getByRole('button', { name: 'New exercise' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Press banca');
  await page.getByRole('group', { name: 'Main muscle' }).getByText('Chest').click();
  await page.getByLabel('Demo GIF file').setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toContainText('GIF');
  await page.getByLabel('Demo GIF file').setInputFiles({ name: 'press.gif', mimeType: 'image/gif', buffer: gif });
  await expect(page.getByAltText('Demo preview')).toBeVisible();
  await page.getByRole('button', { name: 'Create exercise' }).click();
  await page.getByRole('link', { name: /Press banca/ }).click();
  await page.reload();
  const image = page.getByAltText('Press banca demo');
  await expect(image).toBeVisible();
  expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
});
