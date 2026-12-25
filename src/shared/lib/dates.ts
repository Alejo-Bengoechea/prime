/**
 * Dos conceptos que no se mezclan:
 * - Instante: ISO 8601 en UTC (`2026-12-25T17:00:00.000Z`).
 * - Día de calendario: `YYYY-MM-DD`, sin hora ni zona.
 */
export type CalendarDay = string;
export type Instant = string;

export const DEFAULT_TIME_ZONE = 'Europe/Madrid';

const DAY_MS = 86_400_000;

export function toInstant(date: Date): Instant {
  return date.toISOString();
}

/** Día de calendario que corresponde a un instante en una zona horaria. */
export function localDay(date: Date, timeZone: string = DEFAULT_TIME_ZONE): CalendarDay {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function dayToUtc(day: CalendarDay): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

function utcToDay(ms: number): CalendarDay {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isCalendarDay(value: string | null | undefined): value is CalendarDay {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(dayToUtc(value)) && utcToDay(dayToUtc(value)) === value;
}

export function addDays(day: CalendarDay, amount: number): CalendarDay {
  return utcToDay(dayToUtc(day) + amount * DAY_MS);
}

/** Días de `from` a `to`. Positivo si `to` es posterior. */
export function diffDays(from: CalendarDay, to: CalendarDay): number {
  return Math.round((dayToUtc(to) - dayToUtc(from)) / DAY_MS);
}

/** Lunes de la semana a la que pertenece el día. */
export function startOfWeek(day: CalendarDay): CalendarDay {
  const weekday = new Date(dayToUtc(day)).getUTCDay(); // 0 = domingo
  return addDays(day, -((weekday + 6) % 7));
}

/** Los siete días, de lunes a domingo, de la semana que contiene el día. */
export function weekOf(day: CalendarDay): CalendarDay[] {
  const monday = startOfWeek(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

function format(day: CalendarDay, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(dayToUtc(day)));
}

export const formatWeekday = (day: CalendarDay) => format(day, { weekday: 'long' });
export const formatWeekdayShort = (day: CalendarDay) => format(day, { weekday: 'short' });
export const formatDayMonth = (day: CalendarDay) => format(day, { day: 'numeric', month: 'long' });
export const formatDayMonthShort = (day: CalendarDay) => format(day, { day: 'numeric', month: 'short' });
export const formatMonthYear = (day: CalendarDay) => format(day, { month: 'long', year: 'numeric' });
export const formatFullDay = (day: CalendarDay) =>
  `${formatWeekday(day)} ${formatDayMonth(day)}`;

/** "Today", "Yesterday", "Tomorrow" o el nombre del día con su fecha. */
export function relativeDay(day: CalendarDay, today: CalendarDay): string {
  const diff = diffDays(today, day);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return `${formatWeekdayShort(day)} ${formatDayMonthShort(day)}`;
}

export function formatClock(instant: Instant, timeZone: string = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(instant));
}

/** `4:07`, `42:10`, `1:05:22`. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** `48 min`, `1 h 05 min`. */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 1) return '< 1 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}
