import { db } from '@/shared/db/db';
import type { Accent } from '../domain/accents';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings';

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('settings')) };
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch });
  });
}

export const saveAccent = (accent: Accent) => updateSettings({ accent });
