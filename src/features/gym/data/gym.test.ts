import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/shared/db/db';
import { getSettings, saveAccent } from '@/features/settings/data/settings.repo';
import { elapsedMs, NothingCompletedError, repeatOffer, summarize } from '../domain/session';
import { suggestSet } from '../domain/suggestions';
import type { ExerciseKind } from '../domain/types';
import * as exercises from './exercises.repo';
import * as plans from './plans.repo';
import * as routines from './routines.repo';
import * as sessions from './sessions.repo';
import { hasSample, loadSample, removeSample } from './sample';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

const at = (iso: string) => new Date(iso);

const newExercise = (name: string, kind: ExerciseKind = 'weight') =>
  exercises.createExercise({ name, kind, primaryMuscle: 'chest', secondaryMuscles: [] });

async function newRoutine(name: string, ...exerciseIds: string[]) {
  const id = await routines.createRoutine(name);
  await routines.addRoutineExercises(id, exerciseIds);
  return id;
}

const active = async () => (await sessions.getActiveSession())!;

/** Completa el ejercicio indicado con estas series, añadiendo las que falten. */
async function log(sets: [number | null, number][], row = 0) {
  for (const [i, [weight, reps]] of sets.entries()) {
    let session = await active();
    if (!session.exercises[row]!.sets[i]) {
      await sessions.addSet(session.id, session.exercises[row]!.id);
      session = await active();
    }
    const exercise = session.exercises[row]!;
    const set = exercise.sets[i]!;
    await sessions.editSet(session.id, exercise.id, set.id, weight === null ? { reps } : { weight, reps });
    await sessions.completeSet(session.id, exercise.id, set.id);
  }
}

async function train(routineId: string, sets: [number | null, number][], day = '2026-12-20') {
  const id = await sessions.startSession(routineId, at(`${day}T17:00:00Z`));
  await log(sets);
  return sessions.finishSession(id, undefined, at(`${day}T18:00:00Z`));
}

describe('criterio: una serie por ejercicio nuevo y sugerencias por posición', () => {
  it('recorre el flujo completo entre dos rutinas', async () => {
    const press = await newExercise('Press banca');
    const day1 = await newRoutine('DÍA 1', press);

    // Una sola serie, vacía.
    let row = (await routines.getRoutine(day1))!.exercises[0]!;
    expect(row.sets).toHaveLength(1);
    expect(row.sets[0]).toMatchObject({ weight: null, reps: null });
    expect(suggestSet(0, row.sets[0]!, await sessions.getLastPerformance(press))).toEqual({ weight: null, reps: null });

    await train(day1, [[60, 10], [62.5, 8], [65, 6]]);

    // En otra rutina: una serie y la sugerencia de la primera.
    const day2 = await newRoutine('DÍA 2', press);
    row = (await routines.getRoutine(day2))!.exercises[0]!;
    const last = await sessions.getLastPerformance(press);
    expect(row.sets).toHaveLength(1);
    expect(last?.routineName).toBe('DÍA 1');
    expect(suggestSet(0, row.sets[0]!, last)).toEqual({ weight: 60, reps: 10 });

    // Al añadir la segunda aparece el segundo registro.
    await routines.addRoutineSet(day2, row.id);
    row = (await routines.getRoutine(day2))!.exercises[0]!;
    expect(row.sets).toHaveLength(2);
    expect(suggestSet(1, row.sets[1]!, last)).toEqual({ weight: 62.5, reps: 8 });

    // Y lo mismo al entrenar: dos series, no tres.
    await sessions.startSession(day2);
    const session = await active();
    expect(session.exercises[0]!.sets.map((s) => s.suggested)).toEqual([
      { weight: 60, reps: 10 },
      { weight: 62.5, reps: 8 },
    ]);
    await sessions.addSet(session.id, session.exercises[0]!.id);
    expect((await active()).exercises[0]!.sets[2]!.suggested).toEqual({ weight: 65, reps: 6 });
    await sessions.addSet(session.id, session.exercises[0]!.id);
    expect((await active()).exercises[0]!.sets[3]!.suggested).toEqual({ weight: null, reps: null });
  });

  it('la rutina y el ejercicio no bajan de una serie', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    const row = (await routines.getRoutine(id))!.exercises[0]!;
    await routines.removeRoutineSet(id, row.id);
    expect((await routines.getRoutine(id))!.exercises[0]!.sets).toHaveLength(1);
    await sessions.startSession(id);
    const s = await active();
    await sessions.removeLastSet(s.id, s.exercises[0]!.id);
    expect((await active()).exercises[0]!.sets).toHaveLength(1);
  });

  it('las sugerencias solo cuentan al marcarlas', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await train(id, [[60, 10]]);

    await sessions.startSession(id);
    let s = await active();
    expect(summarize(s).setsDone).toBe(0);
    await expect(sessions.finishSession(s.id)).rejects.toBeInstanceOf(NothingCompletedError);

    // Un toque: completar sin escribir registra lo sugerido.
    const row = s.exercises[0]!;
    await sessions.completeSet(s.id, row.id, row.sets[0]!.id);
    s = await active();
    expect(s.exercises[0]!.sets[0]).toMatchObject({ weight: 60, reps: 10 });
    expect(s.exercises[0]!.sets[0]!.completedAt).not.toBeNull();
    await sessions.uncompleteSet(s.id, row.id, row.sets[0]!.id);
    expect(summarize(await active()).setsDone).toBe(0);
  });

  it('no completa una serie sin datos', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    await sessions.startSession(id);
    const s = await active();
    const row = s.exercises[0]!;
    await sessions.completeSet(s.id, row.id, row.sets[0]!.id);
    expect(summarize(await active()).setsDone).toBe(0);
    await sessions.editSet(s.id, row.id, row.sets[0]!.id, { reps: 8 });
    await sessions.completeSet(s.id, row.id, row.sets[0]!.id); // falta el peso
    expect(summarize(await active()).setsDone).toBe(0);
  });

  it('usa solo las series completadas de la última vez', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    const row = (await routines.getRoutine(id))!.exercises[0]!;
    await routines.addRoutineSet(id, row.id);
    await train(id, [[60, 10]]);
    expect((await sessions.getLastPerformance(press))!.sets).toEqual([{ weight: 60, reps: 10 }]);
  });

  it('lo escrito en la rutina manda hasta la siguiente sesión finalizada', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await train(id, [[60, 10]], '2026-01-10');
    const row = (await routines.getRoutine(id))!.exercises[0]!;
    await routines.editRoutineSet(id, row.id, row.sets[0]!.id, { weight: 65 });

    const target = (await routines.getRoutine(id))!.exercises[0]!.sets[0]!;
    expect(suggestSet(0, target, await sessions.getLastPerformance(press))).toEqual({ weight: 65, reps: 10 });

    const later = new Date(Date.now() + 3_600_000);
    const sid = await sessions.startSession(id, later);
    await log([[70, 5]]);
    await sessions.finishSession(sid, undefined, new Date(later.getTime() + 3_600_000));
    expect(suggestSet(0, target, await sessions.getLastPerformance(press))).toEqual({ weight: 70, reps: 5 });
  });
});

describe('criterio: peso corporal y lastre', () => {
  it('son ejercicios independientes con referencias separadas', async () => {
    const dips = await newExercise('Fondos', 'bodyweight');
    const weighted = await newExercise('Fondos lastrados', 'added');
    const id = await newRoutine('DÍA 1', dips, weighted);
    const sid = await sessions.startSession(id, at('2026-12-20T17:00:00Z'));
    await log([[null, 15]], 0);
    await log([[12.5, 8]], 1);
    await sessions.finishSession(sid, undefined, at('2026-12-20T18:00:00Z'));

    expect((await sessions.getLastPerformance(dips))!.sets).toEqual([{ weight: null, reps: 15 }]);
    expect((await sessions.getLastPerformance(weighted))!.sets).toEqual([{ weight: 12.5, reps: 8 }]);
  });

  it('no deja cambiar el tipo cuando ya hay series registradas', async () => {
    const dips = await newExercise('Fondos', 'bodyweight');
    const base = { name: 'Fondos', primaryMuscle: 'chest', secondaryMuscles: [] } as const;
    await exercises.updateExercise(dips, { ...base, secondaryMuscles: [], kind: 'added' });
    await exercises.updateExercise(dips, { ...base, secondaryMuscles: [], kind: 'bodyweight' });
    await train(await newRoutine('DÍA 1', dips), [[null, 12]]);
    await expect(
      exercises.updateExercise(dips, { ...base, secondaryMuscles: [], kind: 'added' }),
    ).rejects.toBeInstanceOf(exercises.KindLockedError);
  });
});

describe('criterio: historial independiente', () => {
  it('editar rutina y ejercicio no altera la sesión guardada', async () => {
    const press = await newExercise('Press banca');
    const id = await newRoutine('DÍA 1', press);
    const { id: sid } = await train(id, [[60, 10], [60, 9]]);
    const before = structuredClone(await sessions.getSession(sid));

    await routines.renameRoutine(id, 'PECHO');
    await routines.removeRoutineExercise(id, (await routines.getRoutine(id))!.exercises[0]!.id);
    await exercises.updateExercise(press, { name: 'Otro', kind: 'weight', primaryMuscle: 'lats', secondaryMuscles: [] });
    await routines.setRoutineArchived(id, true);

    expect(await sessions.getSession(sid)).toEqual(before);
  });

  it('editar la rutina durante la sesión no toca la sesión', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await sessions.startSession(id);
    await routines.removeRoutineExercise(id, (await routines.getRoutine(id))!.exercises[0]!.id);
    expect((await active()).exercises).toHaveLength(1);
  });

  it('un borrador no reemplaza la referencia y descartarlo no deja rastro', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await train(id, [[60, 10]]);
    const sid = await sessions.startSession(id);
    await log([[100, 1]]);
    expect((await sessions.getLastPerformance(press))!.sets).toEqual([{ weight: 60, reps: 10 }]);
    await sessions.discardSession(sid);
    expect(await sessions.getActiveSession()).toBeNull();
    expect(await sessions.listFinishedSessions()).toHaveLength(1);
  });

  it('finalizar dos veces no duplica ni cambia la hora de fin', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const sid = await sessions.startSession(id, at('2026-12-20T17:00:00Z'));
    await log([[60, 10]]);
    const [a, b] = await Promise.all([
      sessions.finishSession(sid, undefined, at('2026-12-20T18:00:00Z')),
      sessions.finishSession(sid, undefined, at('2026-12-20T18:00:01Z')),
    ]);
    const c = await sessions.finishSession(sid);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(elapsedMs(a, 0)).toBe(3_600_000);
    expect(await sessions.listFinishedSessions()).toHaveLength(1);
  });

  it('una sesión finalizada no admite cambios ni descarte', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const saved = await train(id, [[60, 10]]);
    const row = saved.exercises[0]!;
    await sessions.editSet(saved.id, row.id, row.sets[0]!.id, { weight: 999 });
    await sessions.discardSession(saved.id);
    expect(await sessions.getSession(saved.id)).toEqual(saved);
  });

  it('borrar una sesión recupera la referencia anterior', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await train(id, [[60, 10]], '2026-12-18');
    const wrong = await train(id, [[600, 10]], '2026-12-20');
    await sessions.deleteFinishedSession(wrong.id);
    expect((await sessions.getLastPerformance(press))!.sets[0]!.weight).toBe(60);
  });
});

describe('sesión activa', () => {
  it('solo hay una, incluso con dos inicios simultáneos', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const results = await Promise.allSettled([sessions.startSession(id), sessions.startSession(id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((r) => r.status === 'rejected');
    expect((failed as PromiseRejectedResult).reason).toBeInstanceOf(sessions.SessionInProgressError);
    expect(await db.sessions.count()).toBe(1);
  });

  it('conserva el día local de inicio aunque cruce la medianoche', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const sid = await sessions.startSession(id, at('2026-12-25T22:30:00Z')); // 23:30 en Madrid
    await log([[60, 10]]);
    const saved = await sessions.finishSession(sid, undefined, at('2026-12-25T23:40:00Z'));
    expect(saved.localDay).toBe('2026-12-25');
    expect(saved.timeZone).toBe('Europe/Madrid');
  });

  it('guarda los cambios en el orden en que se hacen', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const sid = await sessions.startSession(id);
    const row = (await active()).exercises[0]!;
    const set = row.sets[0]!.id;
    // Como al escribir y marcar sin esperar.
    await Promise.all([
      sessions.editSet(sid, row.id, set, { weight: 6 }),
      sessions.editSet(sid, row.id, set, { weight: 62 }),
      sessions.editSet(sid, row.id, set, { weight: 62.5 }),
      sessions.editSet(sid, row.id, set, { reps: 8 }),
      sessions.completeSet(sid, row.id, set),
    ]);
    expect((await active()).exercises[0]!.sets[0]).toMatchObject({ weight: 62.5, reps: 8, completedAt: expect.any(String) });
  });

  it('una serie completada no se puede vaciar, pero sí corregir', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const sid = await sessions.startSession(id);
    await log([[60, 10]]);
    const row = (await active()).exercises[0]!;
    await sessions.editSet(sid, row.id, row.sets[0]!.id, { weight: null });
    expect((await active()).exercises[0]!.sets[0]!.weight).toBe(60);
    await sessions.editSet(sid, row.id, row.sets[0]!.id, { weight: 61 });
    expect((await active()).exercises[0]!.sets[0]!.weight).toBe(61);
  });

  it('repite la última serie: primero rellena la vacía, después añade', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await routines.addRoutineSet(id, (await routines.getRoutine(id))!.exercises[0]!.id);
    const sid = await sessions.startSession(id);
    expect(repeatOffer((await active()).exercises[0]!)).toBeNull();
    await log([[60, 10]]);
    const rowId = (await active()).exercises[0]!.id;
    await sessions.repeatSet(sid, rowId);
    expect((await active()).exercises[0]!.sets).toHaveLength(2);
    await sessions.repeatSet(sid, rowId);
    const sets = (await active()).exercises[0]!.sets;
    expect(sets).toHaveLength(3);
    expect(sets.every((s) => s.completedAt && s.weight === 60 && s.reps === 10)).toBe(true);
  });

  it('no ofrece repetir si la siguiente ya trae sugerencia', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await routines.addRoutineSet(id, (await routines.getRoutine(id))!.exercises[0]!.id);
    await train(id, [[60, 10], [62.5, 8]]);
    await sessions.startSession(id);
    await log([[60, 10]]);
    expect(repeatOffer((await active()).exercises[0]!)).toBeNull();
  });

  it('cambiar un ejercicio conserva las series ya hechas', async () => {
    const [press, dips, row] = [await newExercise('Press'), await newExercise('Fondos', 'bodyweight'), await newExercise('Remo')];
    const id = await newRoutine('DÍA 1', press, row);
    await routines.addRoutineSet(id, (await routines.getRoutine(id))!.exercises[0]!.id);
    const sid = await sessions.startSession(id);
    await log([[60, 10]]);
    await sessions.replaceExercise(sid, (await active()).exercises[0]!.id, dips);
    let list = (await active()).exercises;
    expect(list.map((e) => [e.name, e.sets.length])).toEqual([['Press', 1], ['Fondos', 1], ['Remo', 1]]);

    // Sin series hechas se sustituye en su sitio.
    const other = await newExercise('Remo en polea');
    await sessions.replaceExercise(sid, list[2]!.id, other);
    list = (await active()).exercises;
    expect(list.map((e) => e.name)).toEqual(['Press', 'Fondos', 'Remo en polea']);

    // Lo previsto al empezar queda intacto.
    expect((await active()).planned.map((e) => e.name)).toEqual(['Press', 'Remo']);
  });

  it('guarda notas y las conserva en el historial', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    const sid = await sessions.startSession(id);
    await log([[60, 10]]);
    await sessions.setExerciseNote(sid, (await active()).exercises[0]!.id, 'Agarre más cerrado');
    const saved = await sessions.finishSession(sid, 'Buen día');
    expect(saved.note).toBe('Buen día');
    expect((await sessions.getLastPerformance(press))!.note).toBe('Agarre más cerrado');
  });
});

describe('rutinas y planes', () => {
  it('duplica sin compartir identificadores y reordena', async () => {
    const id = await newRoutine('DÍA 1', await newExercise('Press'));
    const copyId = (await routines.duplicateRoutine(id))!;
    const [original, copy] = [(await routines.getRoutine(id))!, (await routines.getRoutine(copyId))!];
    expect(copy.name).toBe('DÍA 1 (2)');
    expect(copy.exercises[0]!.exerciseId).toBe(original.exercises[0]!.exerciseId);
    expect(copy.exercises[0]!.id).not.toBe(original.exercises[0]!.id);
    await routines.reorderRoutines([copyId, id]);
    expect((await routines.listRoutines()).map((r) => r.id)).toEqual([copyId, id]);
  });

  it('no repite un ejercicio dentro de la misma rutina', async () => {
    const press = await newExercise('Press');
    const id = await newRoutine('DÍA 1', press);
    await routines.addRoutineExercises(id, [press]);
    expect((await routines.getRoutine(id))!.exercises).toHaveLength(1);
  });

  it('el primer plan queda en uso y al borrarlo deja de estarlo', async () => {
    const planId = await plans.createPlan('Dos semanas');
    await plans.createPlan('Otro');
    expect((await getSettings()).activePlanId).toBe(planId);
    await plans.deletePlan(planId);
    expect((await getSettings()).activePlanId).toBeNull();
    expect(await plans.listPlans()).toHaveLength(1);
  });

  it('la sesión recuerda qué día del plan ocupa', async () => {
    const press = await newExercise('Press');
    const [a, b] = [await newRoutine('A', press), await newRoutine('B', press)];
    const planId = await plans.createPlan('Ciclo');
    for (const r of [a, b, a]) await plans.addPlanDay(planId, r);
    const days = (await plans.getPlan(planId))!.days;
    expect((await train(a, [[1, 1]], '2026-12-20')).planDayId).toBe(days[0]!.id);
    expect((await train(b, [[1, 1]], '2026-12-21')).planDayId).toBe(days[1]!.id);
    expect((await train(a, [[1, 1]], '2026-12-22')).planDayId).toBe(days[2]!.id);
  });

  it('asigna, cambia y libera una fecha', async () => {
    const id = await newRoutine('A');
    await plans.assignDay('2026-12-25', id);
    await plans.assignDay('2026-12-25', null);
    expect(await plans.listAssignments()).toMatchObject([{ date: '2026-12-25', routineId: null }]);
    await plans.clearAssignment('2026-12-25');
    expect(await plans.listAssignments()).toEqual([]);
  });
});

describe('muestra', () => {
  it('es opcional, no crea historial y no se duplica', async () => {
    expect(await hasSample()).toBe(false);
    await loadSample();
    await loadSample();
    expect(await exercises.listExercises()).toHaveLength(16);
    expect(await routines.listRoutines()).toHaveLength(3);
    expect(await sessions.listFinishedSessions()).toEqual([]);
    expect((await plans.getActivePlan())?.name).toBe('Plan de muestra');
  });

  it('al retirarla conserva lo que ya es del usuario', async () => {
    await loadSample();
    const list = await exercises.listExercises();
    const press = list.find((e) => e.name === 'Press banca')!;
    const curl = list.find((e) => e.name === 'Curl de bíceps')!;
    const mine = await newRoutine('MÍA', press.id);
    await train(mine, [[60, 10]]);
    await train(await newRoutine('BRAZO', curl.id), [[12, 12]]);

    await removeSample();
    expect(await hasSample()).toBe(false);
    expect((await exercises.listExercises()).map((e) => e.name)).toEqual(['Curl de bíceps', 'Press banca']);
    expect((await routines.listRoutines()).map((r) => r.name)).toEqual(['MÍA', 'BRAZO']);
    expect(await sessions.listFinishedSessions()).toHaveLength(2);
    expect(await plans.getActivePlan()).toBeNull();
  });
});

it('los ajustes parten de los valores iniciales y se conservan', async () => {
  expect(await getSettings()).toMatchObject({ accent: 'lime', timeZone: 'Europe/Madrid' });
  await saveAccent('honey');
  await plans.createPlan('Plan');
  expect((await getSettings()).accent).toBe('honey');
});

it('guarda la imagen de un ejercicio y borra la anterior al cambiarla', async () => {
  const bytes = new Uint8Array([71, 73, 70]).buffer;
  const input = { name: 'Press', kind: 'weight', primaryMuscle: 'chest', secondaryMuscles: [] } as const;
  const media = { mime: 'image/gif', bytes, thumb: null, thumbMime: null };
  const id = await exercises.createExercise({ ...input, secondaryMuscles: [] }, media);
  const first = (await exercises.getExercise(id))!.mediaId!;
  expect((await exercises.getMedia(first))!.mime).toBe('image/gif');
  await exercises.updateExercise(id, { ...input, secondaryMuscles: [] }, media);
  expect(await exercises.getMedia(first)).toBeNull();
  await exercises.updateExercise(id, { ...input, secondaryMuscles: [] }, null);
  expect((await exercises.getExercise(id))!.mediaId).toBeNull();
  expect(await db.media.count()).toBe(0);
});
