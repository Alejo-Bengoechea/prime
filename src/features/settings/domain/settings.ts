import { DEFAULT_TIME_ZONE } from '@/shared/lib/dates';
import { DEFAULT_ACCENT, type Accent } from './accents';

/** Una sola fila. */
export interface Settings {
  id: 'settings';
  accent: Accent;
  timeZone: string;
  activePlanId: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  accent: DEFAULT_ACCENT,
  timeZone: DEFAULT_TIME_ZONE,
  activePlanId: null,
};
