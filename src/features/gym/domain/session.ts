import { newId } from '@/shared/lib/ids';
import { localDay, toInstant } from '@/shared/lib/dates';
import { suggestSet, usesWeight, type LastPerformance } from './suggestions';
import type { Exercise, Routine, Session, SessionExercise, SessionSet, SetValues } from './types';

function newSet(suggested: SetValues): SessionSet {
  return { id: newId(), suggested, weight: null, reps: null, completedAt: null };
}

/** Un ejercicio que entra a mitad de sesión empieza con exactamente una serie. */
export function newSessionExercise(exercise: Exercise, last: LastPerformance | null): SessionExercise {
  return {
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    kind: exercise.kind,
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: [...exercise.secondaryMuscles],
    note: '',
    sets: [newSet(suggestSet(0, null, last))],
  };
}

interface BuildInput {
  routine: Routine;
  exercises: ReadonlyMap<string, Exercise>;
  lastByExercise: ReadonlyMap<string, LastPerformance | null>;
  plan: { planId: string; planDayId: string } | null;
  now: Date;
  timeZone: string;
}

/** Copia la rutina en una sesión independiente. */
export function buildSession({ routine, exercises, lastByExercise, plan, now, timeZone }: BuildInput): Session {
  const at = toInstant(now);
  const copied: SessionExercise[] = [];
  for (const item of routine.exercises) {
    const exercise = exercises.get(item.exerciseId);
    if (!exercise) continue;
    const last = lastByExercise.get(item.exerciseId) ?? null;
    copied.push({
      ...newSessionExercise(exercise, last),
      sets: item.sets.map((set, i) => newSet(suggestSet(i, set, last))),
    });
  }
  return {
    id: newId(),
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    status: 'active',
    routineId: routine.id,
    routineName: routine.name,
    planId: plan?.planId ?? null,
    planDayId: plan?.planDayId ?? null,
    startedAt: at,
    finishedAt: null,
    localDay: localDay(now, timeZone),
    timeZone,
    note: '',
    planned: copied.map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets.map((s) => ({ ...s.suggested })),
    })),
    exercises: copied,
    performedExerciseIds: [],
  };
}

/* ---------- Series ---------- */

/** Lo escrito o, en su defecto, lo sugerido. */
export function effectiveValues(set: SessionSet): SetValues {
  return { weight: set.weight ?? set.suggested.weight, reps: set.reps ?? set.suggested.reps };
}

/** Primer dato que falta para poder completar la serie. */
export function missingField(set: SessionSet, kind: SessionExercise['kind']): keyof SetValues | null {
  const { weight, reps } = effectiveValues(set);
  if (usesWeight(kind) && weight === null) return 'weight';
  if (reps === null) return 'reps';
  return null;
}

function mapExercise(session: Session, exerciseRowId: string, fn: (e: SessionExercise) => SessionExercise): Session {
  return { ...session, exercises: session.exercises.map((e) => (e.id === exerciseRowId ? fn(e) : e)) };
}

function mapSet(session: Session, exerciseRowId: string, setId: string, fn: (s: SessionSet, e: SessionExercise) => SessionSet) {
  return mapExercise(session, exerciseRowId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? fn(s, e) : s)) }));
}

function complete(set: SessionSet, kind: SessionExercise['kind'], now: Date): SessionSet {
  if (missingField(set, kind)) return set;
  const { weight, reps } = effectiveValues(set);
  return { ...set, weight: usesWeight(kind) ? weight : null, reps, completedAt: set.completedAt ?? toInstant(now) };
}

export function completeSet(session: Session, exerciseRowId: string, setId: string, now: Date): Session {
  return mapSet(session, exerciseRowId, setId, (s, e) => complete(s, e.kind, now));
}

export function uncompleteSet(session: Session, exerciseRowId: string, setId: string): Session {
  return mapSet(session, exerciseRowId, setId, (s) => ({ ...s, completedAt: null }));
}

export function editSet(session: Session, exerciseRowId: string, setId: string, patch: Partial<SetValues>): Session {
  return mapSet(session, exerciseRowId, setId, (s) => {
    // Una serie completada nunca se queda sin datos: se ignora el vacío.
    if (s.completedAt && Object.values(patch).some((v) => v === null)) return s;
    return { ...s, ...patch };
  });
}

export function addSet(session: Session, exerciseRowId: string, last: LastPerformance | null): Session {
  return mapExercise(session, exerciseRowId, (e) => ({
    ...e,
    sets: [...e.sets, newSet(suggestSet(e.sets.length, null, last))],
  }));
}

/** Quita la última serie. Siempre queda al menos una. */
export function removeLastSet(session: Session, exerciseRowId: string): Session {
  return mapExercise(session, exerciseRowId, (e) => (e.sets.length > 1 ? { ...e, sets: e.sets.slice(0, -1) } : e));
}

export type RepeatOffer = { values: SetValues; setId: string | null };

/**
 * Cuándo ofrecer "repetir": ya hay una serie hecha y la siguiente no trae
 * valores propios con los que completarla de un toque.
 */
export function repeatOffer(exercise: SessionExercise): RepeatOffer | null {
  const done = exercise.sets.filter((s) => s.completedAt);
  const source = done.at(-1);
  if (!source) return null;
  const next = exercise.sets.find((s) => !s.completedAt) ?? null;
  if (next && (next.weight !== null || next.reps !== null || !missingField(next, exercise.kind))) return null;
  return { values: { weight: source.weight, reps: source.reps }, setId: next?.id ?? null };
}

/** Registra otra serie igual a la última completada. */
export function repeatSet(session: Session, exerciseRowId: string, now: Date): Session {
  return mapExercise(session, exerciseRowId, (e) => {
    const offer = repeatOffer(e);
    if (!offer) return e;
    const fill = (s: SessionSet): SessionSet => ({ ...s, ...offer.values, completedAt: toInstant(now) });
    return offer.setId
      ? { ...e, sets: e.sets.map((s) => (s.id === offer.setId ? fill(s) : s)) }
      : { ...e, sets: [...e.sets, fill(newSet({ weight: null, reps: null }))] };
  });
}

/* ---------- Ejercicios ---------- */

export function addExercises(session: Session, added: SessionExercise[]): Session {
  const present = new Set(session.exercises.map((e) => e.exerciseId));
  return { ...session, exercises: [...session.exercises, ...added.filter((e) => !present.has(e.exerciseId))] };
}

export function removeExercise(session: Session, exerciseRowId: string): Session {
  return { ...session, exercises: session.exercises.filter((e) => e.id !== exerciseRowId) };
}

/**
 * Cambia un ejercicio por otro. Si el anterior ya tenía series hechas, se
 * conservan con su nombre y el nuevo entra justo después.
 */
export function replaceExercise(session: Session, exerciseRowId: string, replacement: SessionExercise): Session {
  if (session.exercises.some((e) => e.exerciseId === replacement.exerciseId)) return session;
  return {
    ...session,
    exercises: session.exercises.flatMap((e) => {
      if (e.id !== exerciseRowId) return [e];
      const done = e.sets.filter((s) => s.completedAt);
      return done.length > 0 ? [{ ...e, sets: done }, replacement] : [replacement];
    }),
  };
}

export function setExerciseNote(session: Session, exerciseRowId: string, note: string): Session {
  return mapExercise(session, exerciseRowId, (e) => ({ ...e, note }));
}

/* ---------- Lectura ---------- */

export function elapsedMs(session: Pick<Session, 'startedAt' | 'finishedAt'>, now: number): number {
  const end = session.finishedAt ? Date.parse(session.finishedAt) : now;
  return Math.max(0, end - Date.parse(session.startedAt));
}

export function isExerciseDone(exercise: SessionExercise): boolean {
  return exercise.sets.length > 0 && exercise.sets.every((s) => s.completedAt);
}

export interface SessionSummary {
  setsDone: number;
  setsTotal: number;
  repsDone: number;
  exercisesDone: number;
  exercisesPending: number;
  exercisesPerformed: number;
}

export function summarize(session: Pick<Session, 'exercises'>): SessionSummary {
  const sets = session.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.completedAt);
  const exercisesDone = session.exercises.filter(isExerciseDone).length;
  return {
    setsDone: done.length,
    setsTotal: sets.length,
    repsDone: done.reduce((sum, s) => sum + (s.reps ?? 0), 0),
    exercisesDone,
    exercisesPending: session.exercises.length - exercisesDone,
    exercisesPerformed: session.exercises.filter((e) => e.sets.some((s) => s.completedAt)).length,
  };
}

export class NothingCompletedError extends Error {
  constructor() {
    super('No completed sets');
    this.name = 'NothingCompletedError';
  }
}

/** Idempotente: finalizar una sesión finalizada la devuelve igual. */
export function finish(session: Session, now: Date): Session {
  if (session.status === 'finished') return session;
  const performed = session.exercises.filter((e) => e.sets.some((s) => s.completedAt));
  if (performed.length === 0) throw new NothingCompletedError();
  const at = toInstant(new Date(Math.max(now.getTime(), Date.parse(session.startedAt))));
  return {
    ...session,
    status: 'finished',
    finishedAt: at,
    updatedAt: at,
    performedExerciseIds: [...new Set(performed.map((e) => e.exerciseId))],
  };
}
