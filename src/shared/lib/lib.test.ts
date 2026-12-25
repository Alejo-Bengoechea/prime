import { describe, expect, it } from 'vitest';
import { addDays, diffDays, formatDuration, formatElapsed, isCalendarDay, localDay, startOfWeek, weekOf } from './dates';
import { newId } from './ids';
import { cleanDecimalInput, formatNumber, parseDecimal, parseReps } from './numbers';
import { matches, moveItem, uniqueName } from './text';

describe('fechas', () => {
  it('usa el día de Madrid, no el de UTC', () => {
    expect(localDay(new Date('2026-12-25T23:30:00Z'))).toBe('2026-12-26');
    expect(localDay(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
    expect(localDay(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });

  it('semanas de lunes a domingo, también al cruzar de año', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-28')).toBe('2026-12-28');
    expect(weekOf('2027-01-01')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });

  it('suma y resta días sin verse afectada por el cambio de hora', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(diffDays('2026-03-30', '2026-03-28')).toBe(-2);
  });

  it('valida días de calendario', () => {
    expect(isCalendarDay('2026-02-28')).toBe(true);
    expect(isCalendarDay('2026-02-30')).toBe(false);
    expect(isCalendarDay('hoy')).toBe(false);
    expect(isCalendarDay(null)).toBe(false);
  });

  it('da formato a duraciones', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(2_530_000)).toBe('42:10');
    expect(formatElapsed(3_922_000)).toBe('1:05:22');
    expect(formatDuration(20_000)).toBe('< 1 min');
    expect(formatDuration(3_900_000)).toBe('1 h 05 min');
  });
});

describe('números', () => {
  it('acepta coma y punto', () => {
    expect(parseDecimal('62,5')).toBe(62.5);
    expect(parseDecimal('62.5')).toBe(62.5);
    expect(parseDecimal('62,')).toBe(62);
    expect(parseDecimal(',5')).toBe(0.5);
    expect(parseDecimal('0')).toBe(0);
    expect(parseDecimal('1,125')).toBe(1.125);
  });

  it('rechaza lo que no es un número', () => {
    for (const bad of ['', ' ', ',', '.', '1.2.3', '-5', 'abc']) expect(parseDecimal(bad)).toBeNull();
  });

  it('las repeticiones son enteros positivos', () => {
    expect(parseReps('12')).toBe(12);
    for (const bad of ['', '0', '8.5', '-1']) expect(parseReps(bad)).toBeNull();
  });

  it('limpia la entrada mientras se escribe', () => {
    expect(cleanDecimalInput('62,,5kg')).toBe('62,5');
    expect(cleanDecimalInput('1.2.3')).toBe('1.23');
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
  });
});

describe('texto', () => {
  it('busca sin tildes ni mayúsculas', () => {
    expect(matches('Extensión de tríceps en polea', 'triceps ext')).toBe(true);
    expect(matches('DÍA 1', 'dia')).toBe(true);
    expect(matches('Press banca', 'remo')).toBe(false);
  });

  it('genera nombres únicos al duplicar', () => {
    expect(uniqueName('DÍA 1', ['DÍA 1'])).toBe('DÍA 1 (2)');
    expect(uniqueName('DÍA 1 (2)', ['DÍA 1', 'DÍA 1 (2)'])).toBe('DÍA 1 (3)');
  });

  it('mueve elementos', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});

it('genera UUID v4 distintos', () => {
  const ids = new Set(Array.from({ length: 500 }, newId));
  expect(ids.size).toBe(500);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
