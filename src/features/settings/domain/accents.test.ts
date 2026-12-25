import { describe, expect, it } from 'vitest';
import { ACCENTS, ACCENT_NAMES, DEFAULT_ACCENT } from './accents';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// Los mismos valores que `--color-bg`, `--color-surface` y `--color-raised`.
const BACKGROUNDS = ['#0c0d0e', '#151719', '#1f2225'];

describe('colores de acento', () => {
  it('ofrece los cinco acordados y empieza en Lime', () => {
    expect(ACCENT_NAMES.map((a) => ACCENTS[a].label)).toEqual(['Lime', 'Cobalt', 'Mint', 'Coral', 'Honey']);
    expect(DEFAULT_ACCENT).toBe('lime');
  });

  it.each(ACCENT_NAMES)('%s cumple contraste AA', (name) => {
    const { fill, ink, text } = ACCENTS[name];
    expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
    for (const bg of BACKGROUNDS) expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('los textos neutros cumplen contraste AA', () => {
    for (const text of ['#f2f4f3', '#a5abae', '#878e92']) {
      for (const bg of BACKGROUNDS) expect(contrast(text, bg), `${text} en ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
