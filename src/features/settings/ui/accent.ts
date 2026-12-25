import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { getSettings } from '../data/settings.repo';
import { ACCENTS, DEFAULT_ACCENT, isAccent, type Accent } from '../domain/accents';

// La base de datos es la fuente; esta copia solo evita ver otro color al abrir.
const CACHE_KEY = 'prime.accent';

export function applyAccent(accent: Accent): void {
  const { fill, ink, text } = ACCENTS[accent];
  const style = document.documentElement.style;
  style.setProperty('--accent-fill', fill);
  style.setProperty('--accent-ink', ink);
  style.setProperty('--accent-text', text);
  try {
    localStorage.setItem(CACHE_KEY, accent);
  } catch {
    // Sin localStorage solo se pierde la anticipación del color.
  }
}

export function applyCachedAccent(): void {
  let cached: string | null = null;
  try {
    cached = localStorage.getItem(CACHE_KEY);
  } catch {
    // Igual que arriba.
  }
  applyAccent(isAccent(cached) ? cached : DEFAULT_ACCENT);
}

export const useSettings = () => useLiveQuery(getSettings);

export function useAccentSync(): void {
  const accent = useSettings()?.accent;
  useEffect(() => {
    if (accent) applyAccent(accent);
  }, [accent]);
}
