import { expect, test } from '@playwright/test';
import { kilos, loadSample, logSet, nav, readTable, reps, tick } from './helpers';

interface SessionRow {
  status: string;
  startedAt: string;
  finishedAt: string;
  localDay: string;
  exercises: { name: string; sets: { weight: number | null; reps: number | null; completedAt: string | null }[] }[];
}

test('entrena sin conexión: inicia, edita, recarga, reanuda y finaliza', async ({ page, context }) => {
  const start = new Date('2026-12-25T18:00:00+01:00');
  await page.clock.install({ time: start });
  await loadSample(page);

  // Primera carga: el service worker termina de guardar los recursos.
  await expect(page.getByText('Ready to use offline')).toBeVisible({ timeout: 15_000 });

  await context.setOffline(true);
  const reachable = await page.evaluate(() => fetch(`/PRIME-${Math.random()}`).then(() => true, () => false));
  expect(reachable, 'la red debe estar cortada').toBe(false);
  await page.reload();
  await page.getByRole('button', { name: 'Start workout' }).click();

  await logSet(page, 'Press banca', 1, '62,5', '10');
  await kilos(page, 'Press banca', 2).fill('60'); // a medias, sin marcar

  // Bloqueo de 25 minutos y recarga.
  await page.clock.fastForward('25:00');
  await page.reload();
  await expect(page.getByTestId('elapsed')).toHaveText(/^25:\d\d$/);
  await expect(tick(page, 'Press banca', 1)).toBeChecked();
  await expect(kilos(page, 'Press banca', 1)).toHaveValue('62.5');
  await expect(kilos(page, 'Press banca', 2)).toHaveValue('60');
  await expect(tick(page, 'Press banca', 2)).not.toBeChecked();

  // Salir a otra pestaña y volver desde el acceso fijo.
  await nav(page, 'Food').click();
  await page.getByRole('link', { name: /Return to workout: DÍA 1/ }).click();
  await reps(page, 'Press banca', 2).fill('9');
  await tick(page, 'Press banca', 2).click();
  await page.clock.fastForward('20:00');

  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByText("11 sets aren't ticked")).toBeVisible();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('heading', { name: 'DÍA 1 done' })).toBeVisible();
  await expect(page.getByText('45 min')).toBeVisible();

  // Todo sigue ahí tras otra recarga sin red.
  await page.goto('/gym/history');
  await expect(page.getByText('45 min, 2 sets')).toBeVisible();
  const sessions = await readTable<SessionRow>(page, 'sessions');
  expect(sessions).toHaveLength(1);
  const [saved] = sessions;
  expect(saved!.status).toBe('finished');
  expect(saved!.localDay).toBe('2026-12-25');
  const minutes = (Date.parse(saved!.finishedAt) - Date.parse(saved!.startedAt)) / 60_000;
  expect(minutes).toBeGreaterThanOrEqual(45);
  expect(minutes).toBeLessThan(46);
  const done = saved!.exercises.flatMap((e) => e.sets).filter((s) => s.completedAt);
  expect(done.map((s) => [s.weight, s.reps])).toEqual([[62.5, 10], [60, 9]]);
});
