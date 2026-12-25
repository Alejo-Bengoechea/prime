import type { ReactNode } from 'react';
import { cx } from '@/shared/ui/cx';
import { formatDayMonthShort } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/numbers';
import { useMediaUrl } from '../data/hooks';
import { formatSetLong } from '../domain/labels';
import type { LastPerformance } from '../domain/suggestions';
import type { Exercise, ExerciseKind, Routine, Session } from '../domain/types';

/**
 * La forma del entrenamiento: una celda por serie, agrupadas por ejercicio.
 * Es el mismo dibujo en la rutina, durante la sesión y en el historial.
 */
export function SetStrip({ groups, className }: { groups: { total: number; done: number }[]; className?: string }) {
  if (groups.length === 0) return null;
  return (
    <div className={cx('flex h-2 w-full gap-[7px]', className)} aria-hidden="true">
      {groups.map((group, g) => (
        <div key={g} className="flex min-w-0 gap-[2px]" style={{ flexGrow: group.total, flexBasis: 0 }}>
          {Array.from({ length: group.total }, (_, i) => (
            <span
              key={i}
              className={cx(
                'h-full min-w-0 flex-1 rounded-[2px] bg-current transition-opacity duration-200',
                i < group.done ? 'opacity-100' : 'opacity-25',
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export const routineGroups = (routine: Routine) => routine.exercises.map((e) => ({ total: e.sets.length, done: 0 }));
export const sessionGroups = (session: Session) =>
  session.exercises.map((e) => ({ total: e.sets.length, done: e.sets.filter((s) => s.completedAt).length }));

export function routineSize(routine: Routine): string {
  if (routine.exercises.length === 0) return 'No exercises yet';
  const sets = routine.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  return `${plural(routine.exercises.length, 'exercise')}, ${plural(sets, 'set')}`;
}

/** Miniatura fija, o las iniciales si el ejercicio no tiene imagen. */
export function ExerciseTile({ exercise, size = 48 }: { exercise: Pick<Exercise, 'name' | 'mediaId'>; size?: number }) {
  const url = useMediaUrl(exercise.mediaId, 'thumb');
  const initials = exercise.name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /\d/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-control bg-raised text-[15px] font-bold text-faint [font-stretch:112%]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" className="size-full object-cover" /> : initials || exercise.name[0]?.toUpperCase()}
    </span>
  );
}

export function ExerciseMedia({ exercise }: { exercise: Pick<Exercise, 'name' | 'mediaId'> }) {
  const url = useMediaUrl(exercise.mediaId, 'full');
  if (!exercise.mediaId || url === null) {
    return (
      <div className="grid h-24 place-items-center rounded-card border border-dashed border-line text-[15px] text-faint">
        No demo image
      </div>
    );
  }
  return url ? (
    <img src={url} alt={`${exercise.name} demo`} className="max-h-80 w-full rounded-card bg-raised object-contain" />
  ) : (
    <div className="h-48 rounded-card bg-raised" />
  );
}

export function lastLabel(last: LastPerformance): string {
  return `${formatDayMonthShort(last.localDay)}, ${last.routineName}`;
}

export function LastSets({ last, kind }: { last: LastPerformance; kind: ExerciseKind }) {
  return (
    <div>
      <p className="text-[15px] text-muted">{lastLabel(last)}</p>
      <ol className="mt-2 flex flex-col">
        {last.sets.map((set, i) => (
          <li key={i} className="num flex min-h-10 items-center gap-4 border-b border-line text-[17px] last:border-0">
            <span className="w-5 text-faint">{i + 1}</span>
            <span className="font-semibold">{formatSetLong(kind, set)}</span>
          </li>
        ))}
      </ol>
      {last.note && <p className="mt-2 text-[15px] whitespace-pre-line text-muted">{last.note}</p>}
    </div>
  );
}

/** Etiqueta pequeña de estado. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-raised px-1.5 py-0.5 text-[13px] font-semibold text-accent-text">{children}</span>;
}

/** Columnas de la tabla de series, con y sin peso. */
export const SET_GRID: Record<'routine' | 'session', Record<'weight' | 'reps', string>> = {
  routine: {
    weight: 'grid grid-cols-[24px_minmax(0,1fr)_88px_76px] items-center gap-2',
    reps: 'grid grid-cols-[24px_minmax(0,1fr)_120px] items-center gap-2',
  },
  session: {
    weight: 'grid grid-cols-[24px_minmax(0,1fr)_80px_64px_52px] items-center gap-2',
    reps: 'grid grid-cols-[24px_minmax(0,1fr)_96px_52px] items-center gap-2',
  },
};
