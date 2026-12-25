import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { DEFAULT_TIME_ZONE, localDay, type CalendarDay } from '@/shared/lib/dates';
import { getSettings } from '@/features/settings/data/settings.repo';
import type { ScheduleInput } from '../domain/schedule';
import * as exercises from './exercises.repo';
import * as plans from './plans.repo';
import * as routines from './routines.repo';
import * as sessions from './sessions.repo';

/*
 * Lecturas reactivas. En todas, `undefined` es "cargando" y `null` es "no
 * existe". Se actualizan solas con cualquier escritura, también desde otra
 * pestaña.
 */

export const useExercises = () => useLiveQuery(exercises.listExercises);
export const useExercise = (id: string) => useLiveQuery(() => exercises.getExercise(id), [id]);
export const useKindLocked = (id: string | null) =>
  useLiveQuery(() => (id ? exercises.isKindLocked(id) : false), [id]);

export const useRoutines = () => useLiveQuery(routines.listRoutines);
export const useRoutine = (id: string) => useLiveQuery(() => routines.getRoutine(id), [id]);

export const usePlans = () => useLiveQuery(plans.listPlans);
export const usePlan = (id: string) => useLiveQuery(() => plans.getPlan(id), [id]);
export const useActivePlan = () => useLiveQuery(plans.getActivePlan);

export const useActiveSession = () => useLiveQuery(sessions.getActiveSession);
export const useSession = (id: string) => useLiveQuery(() => sessions.getSession(id), [id]);
export const useHistory = () => useLiveQuery(sessions.listFinishedSessions);

export const useLastPerformance = (exerciseId: string) =>
  useLiveQuery(() => sessions.getLastPerformance(exerciseId), [exerciseId]);
export const useLastPerformances = (exerciseIds: string[]) =>
  useLiveQuery(() => sessions.getLastPerformances(exerciseIds), [exerciseIds.join()]);

/** Todo lo que hace falta para saber qué toca cada día. */
export const useSchedule = (today: CalendarDay): ScheduleInput | undefined =>
  useLiveQuery(async () => {
    const [plan, all, assignments, completed] = await Promise.all([
      plans.getActivePlan(),
      routines.listRoutines(),
      plans.listAssignments(),
      sessions.listFinishedSessions(),
    ]);
    return { today, plan, routineIds: new Set(all.filter((r) => !r.archivedAt).map((r) => r.id)), assignments, completed };
  }, [today]);

/** Día de calendario actual. Cambia solo al pasar la medianoche. */
export function useToday(): CalendarDay {
  const timeZone = useLiveQuery(async () => (await getSettings()).timeZone) ?? DEFAULT_TIME_ZONE;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const interval = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);
  return localDay(now, timeZone);
}

/* ---------- Imágenes ---------- */

// Una imagen guardada no cambia (al sustituirla recibe otro id), así que su
// URL se puede reutilizar mientras la app esté abierta.
const urls = new Map<string, string>();

async function mediaUrl(id: string, variant: 'thumb' | 'full'): Promise<string | null> {
  const key = `${variant}:${id}`;
  const cached = urls.get(key);
  if (cached) return cached;
  const media = await exercises.getMedia(id);
  if (!media) return null;
  const blob =
    variant === 'thumb' && media.thumb
      ? new Blob([media.thumb], { type: media.thumbMime ?? 'image/png' })
      : new Blob([media.bytes], { type: media.mime });
  const url = URL.createObjectURL(blob);
  urls.set(key, url);
  return url;
}

export const useMediaUrl = (id: string | null, variant: 'thumb' | 'full') =>
  useLiveQuery(() => (id ? mediaUrl(id, variant) : null), [id, variant]);
