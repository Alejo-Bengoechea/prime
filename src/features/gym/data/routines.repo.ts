import { db } from '@/shared/db/db';
import { newId } from '@/shared/lib/ids';
import { toInstant } from '@/shared/lib/dates';
import { moveItem, uniqueName } from '@/shared/lib/text';
import { editTarget } from '../domain/suggestions';
import type { Routine, RoutineExercise, RoutineSet, SetValues } from '../domain/types';
import { getLastPerformance } from './sessions.repo';

const emptySet = (): RoutineSet => ({ id: newId(), weight: null, reps: null, editedAt: null });

/** Un ejercicio nuevo empieza con exactamente una serie. */
export const newRoutineExercise = (exerciseId: string): RoutineExercise => ({
  id: newId(),
  exerciseId,
  sets: [emptySet()],
});

export async function listRoutines(): Promise<Routine[]> {
  return (await db.routines.orderBy('position').toArray()).filter((r) => !r.deletedAt);
}

export async function getRoutine(id: string): Promise<Routine | null> {
  const routine = await db.routines.get(id);
  return routine && !routine.deletedAt ? routine : null;
}

async function nextPosition(): Promise<number> {
  return ((await db.routines.orderBy('position').last())?.position ?? -1) + 1;
}

export async function createRoutine(name: string): Promise<string> {
  const id = newId();
  const now = toInstant(new Date());
  await db.transaction('rw', db.routines, async () => {
    await db.routines.add({
      id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      name: name.trim(),
      position: await nextPosition(),
      exercises: [],
      archivedAt: null,
      isSample: false,
    });
  });
  return id;
}

async function mutate(id: string, fn: (routine: Routine) => Routine): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const routine = await db.routines.get(id);
    if (!routine || routine.deletedAt) return;
    await db.routines.put({ ...fn(routine), isSample: false, updatedAt: toInstant(new Date()) });
  });
}

const mutateExercise = (id: string, rowId: string, fn: (e: RoutineExercise) => RoutineExercise) =>
  mutate(id, (r) => ({ ...r, exercises: r.exercises.map((e) => (e.id === rowId ? fn(e) : e)) }));

export async function renameRoutine(id: string, name: string): Promise<void> {
  const clean = name.trim();
  if (clean) await mutate(id, (r) => ({ ...r, name: clean }));
}

export async function duplicateRoutine(id: string): Promise<string | null> {
  return db.transaction('rw', db.routines, async () => {
    const source = await db.routines.get(id);
    if (!source) return null;
    const names = (await listRoutines()).map((r) => r.name);
    const now = toInstant(new Date());
    const copy: Routine = {
      ...source,
      id: newId(),
      createdAt: now,
      updatedAt: now,
      name: uniqueName(source.name, names),
      position: await nextPosition(),
      archivedAt: null,
      isSample: false,
      exercises: source.exercises.map((e) => ({
        ...e,
        id: newId(),
        sets: e.sets.map((s) => ({ ...s, id: newId() })),
      })),
    };
    await db.routines.add(copy);
    return copy.id;
  });
}

export async function setRoutineArchived(id: string, archived: boolean): Promise<void> {
  await mutate(id, (r) => ({ ...r, archivedAt: archived ? toInstant(new Date()) : null }));
}

/** Guarda el orden recibido; las archivadas quedan detrás. */
export async function reorderRoutines(orderedIds: string[]): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const all = await listRoutines();
    const rest = all.map((r) => r.id).filter((id) => !orderedIds.includes(id));
    const now = toInstant(new Date());
    await Promise.all(
      [...orderedIds, ...rest].map((id, position) => db.routines.update(id, { position, updatedAt: now })),
    );
  });
}

export const addRoutineExercises = (id: string, exerciseIds: string[]) =>
  mutate(id, (r) => {
    const present = new Set(r.exercises.map((e) => e.exerciseId));
    return { ...r, exercises: [...r.exercises, ...exerciseIds.filter((e) => !present.has(e)).map(newRoutineExercise)] };
  });

export const removeRoutineExercise = (id: string, rowId: string) =>
  mutate(id, (r) => ({ ...r, exercises: r.exercises.filter((e) => e.id !== rowId) }));

export const moveRoutineExercise = (id: string, from: number, to: number) =>
  mutate(id, (r) => ({ ...r, exercises: moveItem(r.exercises, from, to) }));

export const addRoutineSet = (id: string, rowId: string) =>
  mutateExercise(id, rowId, (e) => ({ ...e, sets: [...e.sets, emptySet()] }));

export const removeRoutineSet = (id: string, rowId: string) =>
  mutateExercise(id, rowId, (e) => (e.sets.length > 1 ? { ...e, sets: e.sets.slice(0, -1) } : e));

export async function editRoutineSet(id: string, rowId: string, setId: string, patch: Partial<SetValues>): Promise<void> {
  await db.transaction('rw', db.routines, db.sessions, async () => {
    const routine = await db.routines.get(id);
    const row = routine?.exercises.find((e) => e.id === rowId);
    if (!row) return;
    const last = await getLastPerformance(row.exerciseId);
    const now = toInstant(new Date());
    await mutateExercise(id, rowId, (e) => ({
      ...e,
      sets: e.sets.map((s) => (s.id === setId ? editTarget(s, patch, last, now) : s)),
    }));
  });
}
