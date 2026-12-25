// Genera los iconos de la PWA a partir del rayo. Uso: npm run icons
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const source = await readFile(new URL('../src/shared/ui/Bolt.tsx', import.meta.url), 'utf8');
const path = source.match(/BOLT_PATH = '([^']+)'/)[1];
const out = (name) => new URL(`../public/${name}`, import.meta.url);

/** `scale`: parte del lienzo que ocupa el rayo. */
const svg = (size, scale, radius = 0) => {
  const side = 24 / scale;
  const offset = (side - 24) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-offset} ${-offset} ${side} ${side}"><rect x="${-offset}" y="${-offset}" width="${side}" height="${side}" rx="${side * radius}" fill="#0c0d0e"/><path d="${path}" fill="#c8f13c"/></svg>`;
};

await writeFile(out('favicon.svg'), svg(64, 0.78, 0.22) + '\n');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, scale] of [
  ['icon-192.png', 192, 0.66],
  ['icon-512.png', 512, 0.66],
  ['icon-maskable-512.png', 512, 0.52],
  ['apple-touch-icon.png', 180, 0.64],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg(size, scale)}`);
  await page.screenshot({ path: decodeURIComponent(out(name).pathname).replace(/^\/([A-Za-z]:)/, '$1') });
}
await browser.close();
