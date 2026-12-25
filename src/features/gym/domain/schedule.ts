import { addDays, diffDays, type CalendarDay } from '@/shared/lib/dates';
import type { Assignment, Plan, Session } from './types';

/** Qué toca un día. */
export type DayPlan =
  | { kind: 'routine'; routineId: string; planDayId: string | null; source: 'assigned' | 'plan' }
  | { kind: 'rest'; source: 'assigned' | 'plan' }
  | { kind: 'none' };

export type CompletedRef = Pick<Session, 'localDay' | 'finishedAt' | 'routineId' | 'planId' | 'planDayId'>;

export interface ScheduleInput {
  today: CalendarDay;
  plan: Plan | null;
  /** Rutinas utilizables. Las archivadas se saltan en el plan. */
  routineIds: ReadonlySet<string>;
  assignments: readonly Assignment[];
  /** Sesiones finalizadas, en cualquier orden. */
  completed: readonly CompletedRef[];
}

/** Posición en el ciclo y día en que se alcanzó. */
interface Pointer {
  index: number;
  date: CalendarDay;
}

type UsableDays = Plan['days'];

function usableDays({ plan, routineIds }: Pick<ScheduleInput, 'plan' | 'routineIds'>): UsableDays {
  return plan?.days.filter((d) => d.kind === 'rest' || routineIds.has(d.routineId)) ?? [];
}

/** Siguiente aparición de la rutina en el ciclo a partir de una posición. */
function nextOccurrence(days: UsableDays, routineId: string, after: number): number {
  for (let step = 1; step <= days.length; step++) {
    const index = (after + step + days.length) % days.length;
    const day = days[index];
    if (day?.kind === 'routine' && day.routineId === routineId) return index;
  }
  return -1;
}

/** Última rutina completada que pertenece al plan. */
function lastCompleted(days: UsableDays, plan: Plan, completed: readonly CompletedRef[]): Pointer | null {
  const newestFirst = completed
    .filter((c) => c.finishedAt)
    .sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1));
  for (const ref of newestFirst) {
    const exact = days.findIndex(
      (d) => ref.planId === plan.id && d.id === ref.planDayId && d.kind === 'routine' && d.routineId === ref.routineId,
    );
    const index = exact !== -1 ? exact : nextOccurrence(days, ref.routineId, -1);
    if (index !== -1) return { index, date: ref.localDay };
  }
  return null;
}

/**
 * Lo que propone el plan un día concreto.
 *
 * Cada descanso del ciclo ocupa un día de calendario. Una rutina, en cambio,
 * espera: si se salta un día, sigue siendo la siguiente.
 */
function fromPlan(days: UsableDays, pointer: Pointer, date: CalendarDay): { plan: DayPlan; index: number } | null {
  const elapsed = diffDays(pointer.date, date);
  if (elapsed <= 0) return null;
  for (let step = 1; step <= days.length; step++) {
    const index = (pointer.index + step + days.length) % days.length;
    const day = days[index]!;
    if (day.kind === 'routine') {
      return { index, plan: { kind: 'routine', routineId: day.routineId, planDayId: day.id, source: 'plan' } };
    }
    if (step >= elapsed) return { index, plan: { kind: 'rest', source: 'plan' } };
  }
  return { index: pointer.index, plan: { kind: 'rest', source: 'plan' } };
}

function startPointer(days: UsableDays, input: ScheduleInput): Pointer | null {
  if (!input.plan || days.length === 0) return null;
  const last = lastCompleted(days, input.plan, input.completed);
  if (last) return last;
  // Sin historial se empieza por la primera rutina del ciclo.
  const first = days.findIndex((d) => d.kind === 'routine');
  return { index: Math.max(0, first) - 1, date: addDays(input.today, -1) };
}

/**
 * Qué toca cada día desde hoy hasta `until`. Los días futuros son una
 * previsión que supone cumplido lo anterior.
 */
export function projectDays(input: ScheduleInput, until: CalendarDay): Map<CalendarDay, DayPlan> {
  const days = usableDays(input);
  const assignments = new Map(input.assignments.filter((a) => !a.deletedAt).map((a) => [a.date, a]));
  const doneToday = new Set(input.completed.filter((c) => c.localDay === input.today).map((c) => c.routineId));
  let pointer = startPointer(days, input);

  const result = new Map<CalendarDay, DayPlan>();
  for (let date = input.today; date <= until; date = addDays(date, 1)) {
    const assigned = assignments.get(date);
    if (assigned && assigned.routineId === null) {
      result.set(date, { kind: 'rest', source: 'assigned' });
      continue;
    }
    if (assigned?.routineId && input.routineIds.has(assigned.routineId)) {
      const index = pointer ? nextOccurrence(days, assigned.routineId, pointer.index) : -1;
      result.set(date, {
        kind: 'routine',
        routineId: assigned.routineId,
        planDayId: days[index]?.id ?? null,
        source: 'assigned',
      });
      const alreadyCounted = date === input.today && doneToday.has(assigned.routineId);
      if (index !== -1 && !alreadyCounted) pointer = { index, date };
      continue;
    }
    const proposal = pointer && fromPlan(days, pointer, date);
    result.set(date, proposal?.plan ?? { kind: 'none' });
    if (proposal?.plan.kind === 'routine') pointer = { index: proposal.index, date };
  }
  return result;
}

export function planForDay(input: ScheduleInput, date: CalendarDay): DayPlan {
  if (date >= input.today) return projectDays(input, date).get(date) ?? { kind: 'none' };
  // En el pasado no se reconstruye el plan: solo cuenta lo asignado a mano.
  const assigned = input.assignments.find((a) => a.date === date && !a.deletedAt);
  if (!assigned) return { kind: 'none' };
  if (assigned.routineId === null) return { kind: 'rest', source: 'assigned' };
  return input.routineIds.has(assigned.routineId)
    ? { kind: 'routine', routineId: assigned.routineId, planDayId: null, source: 'assigned' }
    : { kind: 'none' };
}

/** Día del plan que ocupa una rutina al iniciarla ahora. */
export function planDayFor(input: Omit<ScheduleInput, 'assignments'>, routineId: string): string | null {
  const days = usableDays(input);
  const pointer = startPointer(days, { ...input, assignments: [] });
  if (!pointer) return null;
  return days[nextOccurrence(days, routineId, pointer.index)]?.id ?? null;
}

/** Próxima rutina del ciclo, sin tener en cuenta fechas asignadas ni descansos. */
export function nextRoutineDay(input: Omit<ScheduleInput, 'assignments'>): string | null {
  const days = usableDays(input);
  const pointer = startPointer(days, { ...input, assignments: [] });
  if (!pointer) return null;
  for (let step = 1; step <= days.length; step++) {
    const day = days[(pointer.index + step + days.length) % days.length]!;
    if (day.kind === 'routine') return day.id;
  }
  return null;
}
