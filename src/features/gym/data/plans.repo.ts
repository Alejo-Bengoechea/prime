import { db } from '@/shared/db/db';
import { newId } from '@/shared/lib/ids';
import { toInstant, type CalendarDay } from '@/shared/lib/dates';
import { moveItem } from '@/shared/lib/text';
import { getSettings, updateSettings } from '@/features/settings/data/settings.repo';
import type { Assignment, Plan, PlanDay } from '../domain/types';

export async function listPlans(): Promise<Plan[]> {
  return (await db.plans.toArray()).filter((p) => !p.deletedAt).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

export async function getPlan(id: string): Promise<Plan | null> {
  const plan = await db.plans.get(id);
  return plan && !plan.deletedAt ? plan : null;
}

export async function getActivePlan(): Promise<Plan | null> {
  const { activePlanId } = await getSettings();
  return activePlanId ? getPlan(activePlanId) : null;
}

/** El primer plan queda en uso directamente. */
export async function createPlan(name: string): Promise<string> {
  const id = newId();
  const now = toInstant(new Date());
  await db.transaction('rw', db.plans, db.settings, async () => {
    await db.plans.add({ id, createdAt: now, updatedAt: now, deletedAt: null, name: name.trim(), days: [], isSample: false });
    if (!(await getActivePlan())) await updateSettings({ activePlanId: id });
  });
  return id;
}

async function mutate(id: string, fn: (plan: Plan) => Plan): Promise<void> {
  await db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(id);
    if (!plan || plan.deletedAt) return;
    await db.plans.put({ ...fn(plan), isSample: false, updatedAt: toInstant(new Date()) });
  });
}

export async function renamePlan(id: string, name: string): Promise<void> {
  const clean = name.trim();
  if (clean) await mutate(id, (p) => ({ ...p, name: clean }));
}

export const activatePlan = (id: string | null) => updateSettings({ activePlanId: id });

/** `null` añade un descanso. */
export const addPlanDay = (id: string, routineId: string | null) =>
  mutate(id, (p) => {
    const day: PlanDay = routineId ? { id: newId(), kind: 'routine', routineId } : { id: newId(), kind: 'rest' };
    return { ...p, days: [...p.days, day] };
  });

export const removePlanDay = (id: string, dayId: string) =>
  mutate(id, (p) => ({ ...p, days: p.days.filter((d) => d.id !== dayId) }));

export const movePlanDay = (id: string, from: number, to: number) =>
  mutate(id, (p) => ({ ...p, days: moveItem(p.days, from, to) }));

export async function deletePlan(id: string): Promise<void> {
  await db.transaction('rw', db.plans, db.settings, async () => {
    const now = toInstant(new Date());
    await db.plans.update(id, { deletedAt: now, updatedAt: now });
    if ((await getSettings()).activePlanId === id) await updateSettings({ activePlanId: null });
  });
}

/* ---------- Fechas asignadas ---------- */

export async function listAssignments(): Promise<Assignment[]> {
  return (await db.assignments.toArray()).filter((a) => !a.deletedAt);
}

/** `routineId` null fija un descanso explícito. */
export async function assignDay(date: CalendarDay, routineId: string | null): Promise<void> {
  await db.transaction('rw', db.assignments, async () => {
    const now = toInstant(new Date());
    const existing = await db.assignments.get(date);
    await db.assignments.put({ date, routineId, createdAt: existing?.createdAt ?? now, updatedAt: now, deletedAt: null });
  });
}

export async function clearAssignment(date: CalendarDay): Promise<void> {
  const now = toInstant(new Date());
  await db.assignments.update(date, { deletedAt: now, updatedAt: now });
}
