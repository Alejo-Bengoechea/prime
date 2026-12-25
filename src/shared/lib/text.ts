/** Para buscar sin tildes ni mayúsculas: "dia" encuentra "DÍA". */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export function matches(text: string, query: string): boolean {
  const haystack = searchKey(text);
  return searchKey(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/** "DÍA 1" → "DÍA 1 (2)" si el nombre ya existe. */
export function uniqueName(base: string, taken: readonly string[]): string {
  const used = new Set(taken.map(searchKey));
  const root = base.replace(/\s\(\d+\)$/, '');
  for (let n = 2; ; n++) {
    const candidate = `${root} (${n})`;
    if (!used.has(searchKey(candidate))) return candidate;
  }
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}
