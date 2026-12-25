import type { CalendarDay, Instant } from '@/shared/lib/dates';

/** Campos comunes de lo que en la fase 3 se sincronizará. */
export interface Entity {
  id: string;
  createdAt: Instant;
  updatedAt: Instant;
  /** Marca de borrado. Las lecturas ignoran lo que la tenga. */
  deletedAt: Instant | null;
}

export const MUSCLES = [
  'chest',
  'lats',
  'upper-back',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'lower-back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/**
 * - weight: peso total y repeticiones.
 * - bodyweight: solo repeticiones.
 * - added: repeticiones y los kilos añadidos al peso corporal.
 */
export const EXERCISE_KINDS = ['weight', 'bodyweight', 'added'] as const;
export type ExerciseKind = (typeof EXERCISE_KINDS)[number];

export interface Exercise extends Entity {
  name: string;
  kind: ExerciseKind;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  mediaId: string | null;
  archivedAt: Instant | null;
  isSample: boolean;
}

export interface Media {
  id: string;
  createdAt: Instant;
  mime: string;
  bytes: ArrayBuffer;
  /** Primer fotograma en pequeño, para no animar listas enteras. */
  thumbMime: string | null;
  thumb: ArrayBuffer | null;
}

/** Valores que el usuario escribe en la rutina. `null` = seguir la última sesión. */
export interface RoutineSet {
  id: string;
  weight: number | null;
  reps: number | null;
  editedAt: Instant | null;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  /** Siempre una o más. */
  sets: RoutineSet[];
}

export interface Routine extends Entity {
  name: string;
  position: number;
  exercises: RoutineExercise[];
  archivedAt: Instant | null;
  isSample: boolean;
}

export type PlanDay = { id: string; kind: 'routine'; routineId: string } | { id: string; kind: 'rest' };

/** Ciclo de cualquier longitud que vuelve a empezar al terminar. */
export interface Plan extends Entity {
  name: string;
  days: PlanDay[];
  isSample: boolean;
}

/** Decisión explícita para una fecha. Manda sobre el plan. Clave: `date`. */
export interface Assignment {
  date: CalendarDay;
  routineId: string | null; // null = descanso
  createdAt: Instant;
  updatedAt: Instant;
  deletedAt: Instant | null;
}

export interface SetValues {
  weight: number | null;
  reps: number | null;
}

export interface SessionSet extends SetValues {
  id: string;
  /** Propuesta congelada al crear la serie. No cuenta hasta completarla. */
  suggested: SetValues;
  completedAt: Instant | null;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  // Copia: renombrar o editar el ejercicio después no cambia el historial.
  name: string;
  kind: ExerciseKind;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  note: string;
  sets: SessionSet[];
}

export interface PlannedExercise {
  exerciseId: string;
  name: string;
  sets: SetValues[];
}

export interface Session extends Entity {
  status: 'active' | 'finished';
  routineId: string;
  routineName: string;
  planId: string | null;
  planDayId: string | null;
  startedAt: Instant;
  finishedAt: Instant | null;
  /** Día local en que empezó, con la zona usada para calcularlo. */
  localDay: CalendarDay;
  timeZone: string;
  note: string;
  /** Lo previsto al empezar. No se modifica nunca. */
  planned: PlannedExercise[];
  /** Lo ejecutado. */
  exercises: SessionExercise[];
  /** Ejercicios con alguna serie completada. Se rellena al finalizar. */
  performedExerciseIds: string[];
}
