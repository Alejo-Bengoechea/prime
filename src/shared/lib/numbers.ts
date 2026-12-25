/** Deja solo lo que puede formar parte de un decimal con coma o punto. */
export function cleanDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  const sep = cleaned.search(/[.,]/);
  if (sep === -1) return cleaned.slice(0, 4);
  const whole = cleaned.slice(0, sep).slice(0, 4);
  const fraction = cleaned.slice(sep + 1).replace(/[.,]/g, '').slice(0, 3);
  return `${whole}${cleaned[sep]}${fraction}`;
}

export function cleanIntegerInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 4);
}

/** Acepta `62,5` y `62.5`. Devuelve null si no hay un número. */
export function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : null;
}

/** Repeticiones: entero de 1 en adelante. */
export function parseReps(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 ? value : null;
}

export function formatNumber(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
