import { describe, expect, it } from 'vitest';
import { nextRoutineDay, planDayFor, planForDay, projectDays, type CompletedRef, type ScheduleInput } from './schedule';
import type { Assignment, Plan } from './types';

const stamp = '2026-01-01T00:00:00.000Z';
const TODAY = '2026-12-25';

/** "A - B" → rutina A, descanso, rutina B. */
function plan(cycle: string): Plan {
  return {
    id: 'plan', name: 'Plan', createdAt: stamp, updatedAt: stamp, deletedAt: null, isSample: false,
    days: cycle.split(' ').map((c, i) =>
      c === '-' ? { id: `d${i}`, kind: 'rest' } : { id: `d${i}`, kind: 'routine', routineId: c },
    ),
  };
}

function done(routineId: string, localDay: string, planDayId: string | null = null): CompletedRef {
  return { routineId, localDay, finishedAt: `${localDay}T18:00:00.000Z`, planId: planDayId ? 'plan' : null, planDayId };
}

const assign = (date: string, routineId: string | null): Assignment => ({
  date, routineId, createdAt: stamp, updatedAt: stamp, deletedAt: null,
});

function input(partial: Partial<ScheduleInput>): ScheduleInput {
  return { today: TODAY, plan: null, routineIds: new Set(['A', 'B', 'C', 'X']), assignments: [], completed: [], ...partial };
}

const brief = (i: ScheduleInput, date = TODAY) => {
  const day = planForDay(i, date);
  return day.kind === 'routine' ? `${day.routineId}:${day.source}` : day.kind === 'rest' ? `rest:${day.source}` : 'none';
};

describe('siguiente rutina del plan', () => {
  it('sin plan ni asignación no propone nada', () => {
    expect(brief(input({}))).toBe('none');
  });

  it('sin historial empieza por la primera rutina', () => {
    expect(brief(input({ plan: plan('A B C') }))).toBe('A:plan');
    expect(brief(input({ plan: plan('- A B') }))).toBe('A:plan');
  });

  it('propone la siguiente a la última completada', () => {
    expect(brief(input({ plan: plan('A B C'), completed: [done('A', '2026-12-23')] }))).toBe('B:plan');
  });

  it('vuelve a empezar al terminar el ciclo', () => {
    expect(brief(input({ plan: plan('A B C'), completed: [done('C', '2026-12-24')] }))).toBe('A:plan');
  });

  it('usa la más reciente aunque lleguen desordenadas', () => {
    const completed = [done('B', '2026-12-22'), done('C', '2026-12-24'), done('A', '2026-12-20')];
    expect(brief(input({ plan: plan('A B C'), completed }))).toBe('A:plan');
  });

  it('ignora rutinas ajenas al plan', () => {
    const completed = [done('A', '2026-12-22'), done('X', '2026-12-24')];
    expect(brief(input({ plan: plan('A B'), completed }))).toBe('B:plan');
  });

  it('no propone otra el mismo día en que se completa una', () => {
    expect(brief(input({ plan: plan('A B'), completed: [done('A', TODAY)] }))).toBe('none');
  });

  it('se salta las rutinas archivadas', () => {
    const i = input({ plan: plan('A B C'), routineIds: new Set(['A', 'C']), completed: [done('A', '2026-12-24')] });
    expect(brief(i)).toBe('C:plan');
  });

  it('admite un ciclo de dos semanas con rutinas repetidas', () => {
    const cycle = plan('A - B - C - - A - C - B - -');
    // La segunda A (posición 7) va seguida de descanso y C; la primera, de descanso y B.
    const second = input({ plan: cycle, completed: [done('A', '2026-12-23', 'd7')] });
    const first = input({ plan: cycle, completed: [done('A', '2026-12-23', 'd0')] });
    expect(brief(second)).toBe('C:plan');
    expect(brief(first)).toBe('B:plan');
  });

  it('coloca la rutina iniciada a mano en su siguiente aparición', () => {
    const i = input({ plan: plan('A B A C'), completed: [done('B', '2026-12-24', 'd1')] });
    expect(planDayFor(i, 'A')).toBe('d2');
    expect(planDayFor(i, 'B')).toBe('d1');
    expect(planDayFor(i, 'X')).toBeNull();
    expect(nextRoutineDay(i)).toBe('d2');
  });
});

describe('descansos', () => {
  it('respeta el descanso del ciclo y después sigue', () => {
    const i = input({ plan: plan('A - B'), completed: [done('A', '2026-12-24')] });
    expect(brief(i)).toBe('rest:plan');
    expect(brief(i, '2026-12-26')).toBe('B:plan');
  });

  it('dos descansos seguidos ocupan dos días', () => {
    const i = input({ plan: plan('A - - B'), completed: [done('A', '2026-12-24')] });
    expect([brief(i), brief(i, '2026-12-26'), brief(i, '2026-12-27')]).toEqual(['rest:plan', 'rest:plan', 'B:plan']);
  });

  it('la rutina pendiente espera si se saltan días', () => {
    expect(brief(input({ plan: plan('A - B'), completed: [done('A', '2026-12-10')] }))).toBe('B:plan');
  });

  it('un descanso asignado gana al plan sin saltarse la rutina', () => {
    const i = input({ plan: plan('A B'), completed: [done('A', '2026-12-24')], assignments: [assign(TODAY, null)] });
    expect(brief(i)).toBe('rest:assigned');
    expect(brief(i, '2026-12-26')).toBe('B:plan');
  });

  it('un plan solo de descansos no entra en bucle', () => {
    const i = input({ plan: plan('- -') });
    expect(brief(i)).toBe('rest:plan');
    expect(brief(i, '2027-01-15')).toBe('rest:plan');
  });
});

describe('fechas asignadas', () => {
  it('tienen prioridad sobre el plan', () => {
    const i = input({ plan: plan('A B C'), completed: [done('A', '2026-12-24')], assignments: [assign(TODAY, 'C')] });
    expect(brief(i)).toBe('C:assigned');
    // Tras C el ciclo vuelve a A.
    expect(brief(i, '2026-12-26')).toBe('A:plan');
  });

  it('una rutina ajena al plan no lo hace avanzar', () => {
    const i = input({ plan: plan('A B'), completed: [done('A', '2026-12-24')], assignments: [assign(TODAY, 'X')] });
    expect(brief(i)).toBe('X:assigned');
    expect(brief(i, '2026-12-26')).toBe('B:plan');
  });

  it('completar la asignada de hoy no avanza dos veces', () => {
    const i = input({ plan: plan('A B A C'), completed: [done('A', TODAY, 'd0')], assignments: [assign(TODAY, 'A')] });
    expect(brief(i, '2026-12-26')).toBe('B:plan');
  });

  it('ignora las borradas y las de rutinas archivadas', () => {
    const cleared = { ...assign(TODAY, 'C'), deletedAt: stamp };
    expect(brief(input({ plan: plan('A B'), assignments: [cleared] }))).toBe('A:plan');
    expect(brief(input({ plan: plan('A B'), assignments: [assign(TODAY, 'archivada')] }))).toBe('A:plan');
  });

  it('en el pasado solo muestra lo asignado', () => {
    const i = input({ plan: plan('A B'), assignments: [assign('2026-12-20', 'B')] });
    expect(brief(i, '2026-12-20')).toBe('B:assigned');
    expect(brief(i, '2026-12-21')).toBe('none');
  });
});

it('proyecta la semana completa', () => {
  const days = projectDays(input({ plan: plan('A - B -') }), '2026-12-31');
  expect([...days.values()].map((d) => (d.kind === 'routine' ? d.routineId : '-')).join('')).toBe('A-B-A-B');
});
