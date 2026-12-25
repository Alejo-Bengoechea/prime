import { db } from '@/shared/db/db';
import { localDay, toInstant } from '@/shared/lib/dates';
import { moveItem } from '@/shared/lib/text';
import { getSettings } from '@/features/settings/data/settings.repo';
import { planDayFor } from '../domain/schedule';
import * as rules from '../domain/session';
import { latestPerformance, type LastPerformance } from '../domain/suggestions';
import type { Exercise, Session, SetValues } from '../domain/types';

export class SessionInProgressError extends Error {
  readonly sessionId: string;
  constructor(sessionId: string) {
    super('A session is already in progress');
    this.name = 'SessionInProgressError';
    this.sessionId = sessionId;
  }
}

/* ---------- Lectura ---------- */

export async function getActiveSession(): Promise<Session | null> {
  return (await db.sessions.where('status').equals('active').first()) ?? null;
}

export async function getSession(id: string): Promise<Session | null> {
  const session = await db.sessions.get(id);
  return session && !session.deletedAt ? session : null;
}

/** Sesiones finalizadas, la más reciente primero. */
export async function listFinishedSessions(): Promise<Session[]> {
  const sessions = await db.sessions.orderBy('finishedAt').reverse().toArray();
  return sessions.filter((s) => s.status === 'finished' && !s.deletedAt);
}

export async function getLastPerformance(exerciseId: string): Promise<LastPerformance | null> {
  // `performedExerciseIds` solo se rellena al finalizar: un borrador no aparece.
  const sessions = await db.sessions.where('performedExerciseIds').equals(exerciseId).toArray();
  return latestPerformance(sessions, exerciseId);
}

export async function getLastPerformances(exerciseIds: string[]): Promise<Map<string, LastPerformance | null>> {
  const entries = await Promise.all(exerciseIds.map(async (id) => [id, await getLastPerformance(id)] as const));
  return new Map(entries);
}

/* ---------- Ciclo de vida ---------- */

export async function startSession(routineId: string, now = new Date()): Promise<string> {
  return db.transaction('rw', [db.sessions, db.routines, db.exercises, db.plans, db.settings], async () => {
    const active = await getActiveSession();
    if (active) throw new SessionInProgressError(active.id);

    const routine = await db.routines.get(routineId);
    if (!routine || routine.deletedAt) throw new Error('Routine not found');
    if (routine.exercises.length === 0) throw new Error('Routine has no exercises');

    const ids = routine.exercises.map((e) => e.exerciseId);
    const found = (await db.exercises.bulkGet(ids)).filter((e): e is Exercise => !!e);
    const { timeZone, activePlanId } = await getSettings();

    let planRef: { planId: string; planDayId: string } | null = null;
    const plan = activePlanId ? await db.plans.get(activePlanId) : undefined;
    if (plan && !plan.deletedAt) {
      const usable = (await db.routines.toArray()).filter((r) => !r.deletedAt && !r.archivedAt).map((r) => r.id);
      const planDayId = planDayFor(
        { today: localDay(now, timeZone), plan, routineIds: new Set(usable), completed: await listFinishedSessions() },
        routineId,
      );
      if (planDayId) planRef = { planId: plan.id, planDayId };
    }

    const session = rules.buildSession({
      routine,
      exercises: new Map(found.map((e) => [e.id, e])),
      lastByExercise: await getLastPerformances(ids),
      plan: planRef,
      now,
      timeZone,
    });
    await db.sessions.add(session);
    return session.id;
  });
}

/** Pulsar finalizar dos veces devuelve la misma sesión, sin duplicarla. */
export async function finishSession(id: string, note?: string, now = new Date()): Promise<Session> {
  return db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id);
    if (!session) throw new Error('Session not found');
    if (session.status === 'finished') return session;
    const finished = rules.finish(note === undefined ? session : { ...session, note }, now);
    await db.sessions.put(finished);
    return finished;
  });
}

/** Elimina un borrador. Una sesión finalizada no se toca. */
export async function discardSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id);
    if (session?.status === 'active') await db.sessions.delete(id);
  });
}

/** Marca de borrado sobre una sesión del historial. */
export async function deleteFinishedSession(id: string): Promise<void> {
  const now = toInstant(new Date());
  await db.sessions.update(id, { deletedAt: now, updatedAt: now });
}

/* ---------- Edición de la sesión activa ---------- */

/** Cada cambio se guarda en su propia transacción, en el orden en que ocurre. */
async function mutate(id: string, fn: (session: Session) => Session | Promise<Session>): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(id);
    if (session?.status !== 'active') return;
    const next = await fn(session);
    if (next !== session) await db.sessions.put({ ...next, updatedAt: toInstant(new Date()) });
  });
}

export const completeSet = (id: string, rowId: string, setId: string) =>
  mutate(id, (s) => rules.completeSet(s, rowId, setId, new Date()));

export const uncompleteSet = (id: string, rowId: string, setId: string) =>
  mutate(id, (s) => rules.uncompleteSet(s, rowId, setId));

export const editSet = (id: string, rowId: string, setId: string, patch: Partial<SetValues>) =>
  mutate(id, (s) => rules.editSet(s, rowId, setId, patch));

export const addSet = (id: string, rowId: string) =>
  mutate(id, async (s) => {
    const row = s.exercises.find((e) => e.id === rowId);
    return row ? rules.addSet(s, rowId, await getLastPerformance(row.exerciseId)) : s;
  });

export const removeLastSet = (id: string, rowId: string) => mutate(id, (s) => rules.removeLastSet(s, rowId));

export const repeatSet = (id: string, rowId: string) => mutate(id, (s) => rules.repeatSet(s, rowId, new Date()));

export const removeExercise = (id: string, rowId: string) => mutate(id, (s) => rules.removeExercise(s, rowId));

export const moveExercise = (id: string, from: number, to: number) =>
  mutate(id, (s) => ({ ...s, exercises: moveItem(s.exercises, from, to) }));

export const setExerciseNote = (id: string, rowId: string, note: string) =>
  mutate(id, (s) => rules.setExerciseNote(s, rowId, note));

export const setSessionNote = (id: string, note: string) => mutate(id, (s) => ({ ...s, note }));

async function sessionExercises(exerciseIds: string[]) {
  const found = (await db.exercises.bulkGet(exerciseIds)).filter((e): e is Exercise => !!e);
  return Promise.all(found.map(async (e) => rules.newSessionExercise(e, await getLastPerformance(e.id))));
}

export async function addExercises(id: string, exerciseIds: string[]): Promise<void> {
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const added = await sessionExercises(exerciseIds);
    await mutate(id, (s) => rules.addExercises(s, added));
  });
}

export async function replaceExercise(id: string, rowId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const [replacement] = await sessionExercises([exerciseId]);
    if (replacement) await mutate(id, (s) => rules.replaceExercise(s, rowId, replacement));
  });
}
