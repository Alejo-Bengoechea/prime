import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { finish, logSet } from './helpers';

const DIST = join(import.meta.dirname, '..', 'dist-e2e');
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

/** Sirve la compilación y puede "publicar" una versión nueva en caliente. */
function serveVersions() {
  let version = 1;
  const server: Server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    const file = extname(path) ? path : '/index.html';
    try {
      let body: Buffer | string = await readFile(join(DIST, file));
      if (version > 1 && file === '/index.html') body = body.toString().replace('<head>', `<head><meta name="build" content="${version}">`);
      if (version > 1 && file === '/sw.js') {
        const next = body.toString().replace(/(url:"index\.html",revision:")[^"]*|(revision:")[^"]*(",url:"index\.html")/, `$1$2v${version}$3`);
        if (next === body.toString()) throw new Error('sw.js no contiene la entrada de index.html');
        body = next;
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return { server, publish: () => version++ };
}

test('una versión nueva espera a que termine el entrenamiento', async ({ page }) => {
  const { server, publish } = serveVersions();
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  try {
    await page.goto(base);
    await expect(page.getByText('Ready to use offline')).toBeVisible({ timeout: 15_000 });
    await page.reload(); // desde aquí la controla el service worker
    await page.getByRole('button', { name: 'Load sample routines' }).click();
    await page.getByRole('button', { name: 'Start workout' }).click();
    await page.evaluate(() => Object.assign(window, { sameLoad: true }));

    publish();
    await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await registration.update();
      while (!registration.waiting) await new Promise((r) => setTimeout(r, 50));
    });
    await logSet(page, 'Press banca', 1, '60', '10');
    await expect(page.getByText('A new version is ready.')).toHaveCount(0);
    expect(await page.evaluate(() => 'sameLoad' in window), 'no debe recargarse sola').toBe(true);

    await finish(page);
    await expect(page.getByText('A new version is ready.')).toBeVisible();
    expect(await page.evaluate(() => 'sameLoad' in window)).toBe(true);

    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.locator('meta[name="build"]')).toHaveAttribute('content', '2');
    await page.goto(`${base}/gym/history`);
    await expect(page.getByRole('link', { name: /DÍA 1/ })).toBeVisible();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
