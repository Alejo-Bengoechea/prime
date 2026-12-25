import { db } from '@/shared/db/db';
import { newId } from '@/shared/lib/ids';
import { toInstant } from '@/shared/lib/dates';
import { getSettings, updateSettings } from '@/features/settings/data/settings.repo';
import type { Exercise, ExerciseKind, Muscle, Plan, Routine } from '../domain/types';

/**
 * Muestra opcional: ejercicios, rutinas y un plan. Nunca crea sesiones, para
 * no mezclar datos ficticios con el historial real.
 *
 * Los identificadores son fijos, así cargarla dos veces no duplica nada.
 */
const sampleId = (group: number, n: number) =>
  `00000000-0000-4000-8${String(group).padStart(3, '0')}-${String(n).padStart(12, '0')}`;

type Row = [name: string, kind: ExerciseKind, primary: Muscle, secondary?: Muscle[]];

const EXERCISES = {
  pressBanca: ['Press banca', 'weight', 'chest', ['triceps', 'shoulders']],
  pressInclinado: ['Press inclinado con mancuernas', 'weight', 'chest', ['shoulders', 'triceps']],
  fondos: ['Fondos', 'bodyweight', 'chest', ['triceps', 'shoulders']],
  fondosLastrados: ['Fondos lastrados', 'added', 'chest', ['triceps', 'shoulders']],
  pressMilitar: ['Press militar', 'weight', 'shoulders', ['triceps']],
  elevaciones: ['Elevaciones laterales', 'weight', 'shoulders'],
  dominadas: ['Dominadas', 'bodyweight', 'lats', ['biceps', 'upper-back']],
  remoBarra: ['Remo con barra', 'weight', 'upper-back', ['lats', 'biceps']],
  jalon: ['Jalón al pecho', 'weight', 'lats', ['biceps']],
  curl: ['Curl de bíceps', 'weight', 'biceps', ['forearms']],
  triceps: ['Extensión de tríceps en polea', 'weight', 'triceps'],
  sentadilla: ['Sentadilla', 'weight', 'quads', ['glutes', 'lower-back']],
  pesoMuertoRumano: ['Peso muerto rumano', 'weight', 'hamstrings', ['glutes', 'lower-back']],
  hipThrust: ['Hip thrust', 'weight', 'glutes', ['hamstrings']],
  gemelo: ['Elevación de gemelo', 'weight', 'calves'],
  elevacionPiernas: ['Elevación de piernas colgado', 'bodyweight', 'abs', ['forearms']],
} satisfies Record<string, Row>;

type Key = keyof typeof EXERCISES;
const KEYS = Object.keys(EXERCISES) as Key[];
const exerciseId = (key: Key) => sampleId(1, KEYS.indexOf(key) + 1);

const ROUTINES: { name: string; exercises: [Key, number][] }[] = [
  { name: 'DÍA 1', exercises: [['pressBanca', 3], ['pressInclinado', 3], ['fondosLastrados', 2], ['elevaciones', 3], ['triceps', 2]] },
  { name: 'DÍA 2', exercises: [['sentadilla', 3], ['pesoMuertoRumano', 3], ['hipThrust', 2], ['gemelo', 3]] },
  { name: 'DÍA 3', exercises: [['dominadas', 3], ['remoBarra', 3], ['jalon', 2], ['curl', 3], ['elevacionPiernas', 2]] },
];
const routineId = (i: number) => sampleId(2, i + 1);
const PLAN_ID = sampleId(3, 1);

export async function loadSample(): Promise<void> {
  const now = toInstant(new Date());
  const base = { createdAt: now, updatedAt: now, deletedAt: null, isSample: true };

  await db.transaction('rw', [db.exercises, db.routines, db.plans, db.settings], async () => {
    for (const key of KEYS) {
      const id = exerciseId(key);
      const existing = await db.exercises.get(id);
      if (existing && !existing.deletedAt) continue;
      const [name, kind, primaryMuscle, secondaryMuscles = []] = EXERCISES[key] as Row;
      const exercise: Exercise = { ...base, id, name, kind, primaryMuscle, secondaryMuscles, mediaId: null, archivedAt: null };
      await db.exercises.put(exercise);
    }

    let position = ((await db.routines.orderBy('position').last())?.position ?? -1) + 1;
    for (const [i, sample] of ROUTINES.entries()) {
      const id = routineId(i);
      const existing = await db.routines.get(id);
      if (existing && !existing.deletedAt) continue;
      const routine: Routine = {
        ...base,
        id,
        name: sample.name,
        position: position++,
        archivedAt: null,
        exercises: sample.exercises.map(([key, sets]) => ({
          id: newId(),
          exerciseId: exerciseId(key),
          sets: Array.from({ length: sets }, () => ({ id: newId(), weight: null, reps: null, editedAt: null })),
        })),
      };
      await db.routines.put(routine);
    }

    const existingPlan = await db.plans.get(PLAN_ID);
    if (!existingPlan || existingPlan.deletedAt) {
      const plan: Plan = {
        ...base,
        id: PLAN_ID,
        name: 'Plan de muestra',
        days: [
          { id: newId(), kind: 'routine', routineId: routineId(0) },
          { id: newId(), kind: 'rest' },
          { id: newId(), kind: 'routine', routineId: routineId(1) },
          { id: newId(), kind: 'rest' },
          { id: newId(), kind: 'routine', routineId: routineId(2) },
          { id: newId(), kind: 'rest' },
        ],
      };
      await db.plans.put(plan);
    }

    const { activePlanId } = await getSettings();
    const active = activePlanId ? await db.plans.get(activePlanId) : undefined;
    if (!active || active.deletedAt) await updateSettings({ activePlanId: PLAN_ID });
  });
}

export async function hasSample(): Promise<boolean> {
  const live = (row: { isSample: boolean; deletedAt: string | null }) => row.isSample && !row.deletedAt;
  const [plans, routines, exercises] = await Promise.all([
    db.plans.filter(live).count(),
    db.routines.filter(live).count(),
    db.exercises.filter(live).count(),
  ]);
  return plans + routines + exercises > 0;
}

/**
 * Retira la muestra. Lo que el usuario haya editado deja de ser muestra, y lo
 * que use en sus planes, rutinas o sesiones se conserva como suyo.
 */
export async function removeSample(): Promise<void> {
  const now = toInstant(new Date());
  const gone = { deletedAt: now, updatedAt: now };
  const kept = { isSample: false, updatedAt: now };

  await db.transaction('rw', [db.exercises, db.routines, db.plans, db.sessions, db.settings], async () => {
    const { activePlanId } = await getSettings();
    for (const plan of await db.plans.toArray()) {
      if (!plan.isSample || plan.deletedAt) continue;
      await db.plans.update(plan.id, gone);
      if (plan.id === activePlanId) await updateSettings({ activePlanId: null });
    }

    const plans = (await db.plans.toArray()).filter((p) => !p.deletedAt);
    const plannedRoutines = new Set(plans.flatMap((p) => p.days.flatMap((d) => (d.kind === 'routine' ? [d.routineId] : []))));
    for (const routine of await db.routines.toArray()) {
      if (!routine.isSample || routine.deletedAt) continue;
      await db.routines.update(routine.id, plannedRoutines.has(routine.id) ? kept : gone);
    }

    const routines = (await db.routines.toArray()).filter((r) => !r.deletedAt);
    const sessions = (await db.sessions.toArray()).filter((s) => !s.deletedAt);
    const used = new Set([
      ...routines.flatMap((r) => r.exercises.map((e) => e.exerciseId)),
      ...sessions.flatMap((s) => (s.status === 'finished' ? s.performedExerciseIds : s.exercises.map((e) => e.exerciseId))),
    ]);
    for (const exercise of await db.exercises.toArray()) {
      if (!exercise.isSample || exercise.deletedAt) continue;
      await db.exercises.update(exercise.id, used.has(exercise.id) ? kept : gone);
    }
  });
}
