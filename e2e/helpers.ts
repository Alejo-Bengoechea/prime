import { expect, type Page } from '@playwright/test';

export const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });

export async function createRoutine(page: Page, name: string) {
  await page.goto('/gym');
  await page.getByRole('button', { name: 'New routine' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Create routine' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeAttached();
}

export type Kind = 'Weight and reps' | 'Reps only' | 'Reps and added weight';

/** Con la hoja de ejercicios abierta, crea uno nuevo y lo añade. */
export async function createAndAdd(page: Page, name: string, kind: Kind = 'Weight and reps', muscle = 'Chest') {
  await page.getByRole('button', { name: 'Add exercises' }).last().click();
  await page.getByRole('button', { name: 'New exercise' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByText(kind, { exact: true }).click();
  await page.getByRole('group', { name: 'Main muscle' }).getByText(muscle, { exact: true }).click();
  await page.getByRole('button', { name: 'Create exercise' }).click();
  await page.getByRole('button', { name: 'Add 1 exercise' }).click();
  await expect(page.getByRole('main').getByRole('button', { name: `${name} options` })).toBeVisible();
}

export async function addExisting(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add exercises' }).last().click();
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await page.getByRole('button', { name: 'Add 1 exercise' }).click();
  await expect(page.getByRole('main').getByRole('button', { name: `${name} options` })).toBeVisible();
}

export const kilos = (page: Page, exercise: string, set: number, label = 'kilos') =>
  page.getByLabel(`${exercise}, set ${set}, ${label}`, { exact: true });
export const reps = (page: Page, exercise: string, set: number) =>
  page.getByLabel(`${exercise}, set ${set}, reps`, { exact: true });
export const tick = (page: Page, exercise: string, set: number) =>
  page.getByRole('checkbox', { name: `${exercise}, set ${set} done`, exact: true });

/** Escribe una serie y la marca. */
export async function logSet(page: Page, exercise: string, set: number, weight: string | null, count: string) {
  if (weight !== null) await kilos(page, exercise, set).fill(weight);
  await reps(page, exercise, set).fill(count);
  await tick(page, exercise, set).click();
  await expect(tick(page, exercise, set)).toBeChecked();
}

export async function startFromRoutine(page: Page) {
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByTestId('elapsed')).toBeVisible();
}

export async function finish(page: Page) {
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('button', { name: 'Back to Home' })).toBeVisible();
}

export async function loadSample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load sample routines' }).click();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
}

/** Lee una tabla de IndexedDB directamente, sin pasar por la app. */
export function readTable<T>(page: Page, table: string): Promise<T[]> {
  return page.evaluate(
    (name) =>
      new Promise<never[]>((resolve, reject) => {
        const open = indexedDB.open('prime');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).getAll();
          request.onsuccess = () => {
            open.result.close();
            resolve(request.result as never[]);
          };
          request.onerror = () => reject(request.error);
        };
      }),
    table,
  );
}
