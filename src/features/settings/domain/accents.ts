/**
 * Cada color tiene tres usos con contraste comprobado en `accents.test.ts`:
 * - fill: superficies de color.
 * - ink: texto sobre `fill`.
 * - text: texto e iconos sobre los fondos oscuros.
 */
export const ACCENTS = {
  lime: { label: 'Lime', fill: '#c8f13c', ink: '#12160a', text: '#c8f13c' },
  cobalt: { label: 'Cobalt', fill: '#2f5bff', ink: '#ffffff', text: '#8ba6ff' },
  mint: { label: 'Mint', fill: '#63e2b7', ink: '#0a1713', text: '#63e2b7' },
  coral: { label: 'Coral', fill: '#ff7d68', ink: '#1d0c09', text: '#ff8f7d' },
  honey: { label: 'Honey', fill: '#f6bb3f', ink: '#1a1306', text: '#f6bb3f' },
} as const;

export type Accent = keyof typeof ACCENTS;
export const ACCENT_NAMES = Object.keys(ACCENTS) as Accent[];
export const DEFAULT_ACCENT: Accent = 'lime';

export function isAccent(value: unknown): value is Accent {
  return typeof value === 'string' && value in ACCENTS;
}
