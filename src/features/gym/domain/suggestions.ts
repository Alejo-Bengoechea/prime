import type { CalendarDay, Instant } from '@/shared/lib/dates';
import type { ExerciseKind, RoutineSet, Session, SetValues } from './types';

/** Lo que se hizo la última vez con un ejercicio. */
export interface LastPerformance {
  sessionId: string;
  routineName: string;
  localDay: CalendarDay;
  finishedAt: Instant;
  note: string;
  /** Solo series completadas, en orden. */
  sets: SetValues[];
}

const EMPTY: SetValues = { weight: null, reps: null };

export function performanceIn(session: Session, exerciseId: string): LastPerformance | null {
  if (session.status !== 'finished' || !session.finishedAt || session.deletedAt) return null;
  const entries = session.exercises.filter((e) => e.exerciseId === exerciseId);
  const sets = entries
    .flatMap((e) => e.sets)
    .filter((s) => s.completedAt)
    .map((s) => ({ weight: s.weight, reps: s.reps }));
  if (sets.length === 0) return null;
  return {
    sessionId: session.id,
    routineName: session.routineName,
    localDay: session.localDay,
    finishedAt: session.finishedAt,
    note: entries.map((e) => e.note).filter(Boolean).join('\n'),
    sets,
  };
}

/** Última sesión finalizada con el ejercicio, venga de la rutina que venga. */
export function latestPerformance(sessions: readonly Session[], exerciseId: string): LastPerformance | null {
  let latest: LastPerformance | null = null;
  for (const session of sessions) {
    const found = performanceIn(session, exerciseId);
    if (found && (!latest || found.finishedAt > latest.finishedAt)) latest = found;
  }
  return latest;
}

/**
 * Propuesta para la serie en `position` (desde 0).
 *
 * Lo escrito en la rutina vale para el próximo entrenamiento. En cuanto se
 * finaliza una sesión posterior con ese ejercicio, manda lo que se hizo.
 */
export function suggestSet(
  position: number,
  target: Pick<RoutineSet, 'weight' | 'reps' | 'editedAt'> | null,
  last: LastPerformance | null,
): SetValues {
  const previous = last?.sets[position] ?? EMPTY;
  if (!target?.editedAt) return { ...previous };
  const targetIsNewer = !last || target.editedAt > last.finishedAt;
  const [first, second] = targetIsNewer ? [target, previous] : [previous, target];
  return { weight: first.weight ?? second.weight, reps: first.reps ?? second.reps };
}

/** Lo que la rutina muestra como escrito a mano: solo si sigue vigente. */
export function activeTarget(target: RoutineSet, last: LastPerformance | null): SetValues {
  if (!target.editedAt) return { ...EMPTY };
  if (last && target.editedAt <= last.finishedAt) return { ...EMPTY };
  return { weight: target.weight, reps: target.reps };
}

export function usesWeight(kind: ExerciseKind): boolean {
  return kind !== 'bodyweight';
}

/**
 * Escribe un objetivo en la rutina. Si el anterior ya había caducado, el otro
 * campo se vacía para que no reviva un valor antiguo.
 */
export function editTarget(
  set: RoutineSet,
  patch: Partial<SetValues>,
  last: LastPerformance | null,
  now: Instant,
): RoutineSet {
  return { ...set, ...activeTarget(set, last), ...patch, editedAt: now };
}
