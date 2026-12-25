import { ArrowDownUp, Play, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatDayMonthShort } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/Button';
import { EmptyState, SectionTitle } from '@/shared/ui/layout';
import { ReorderList } from '@/shared/ui/ReorderList';
import { Sheet } from '@/shared/ui/Sheet';
import { useHistory, useRoutines } from '../data/hooks';
import { createRoutine, reorderRoutines, setRoutineArchived } from '../data/routines.repo';
import { loadSample } from '../data/sample';
import type { Routine } from '../domain/types';
import { NameSheet } from './NameSheet';
import { routineGroups, routineSize, SetStrip } from './parts';
import { useStartSession } from './useStartSession';
import { moveItem } from '@/shared/lib/text';

export function RoutinesPage() {
  const all = useRoutines();
  const history = useHistory();
  const navigate = useNavigate();
  const { start, dialog } = useStartSession();
  const [sheet, setSheet] = useState<'new' | 'order' | null>(null);

  if (!all || !history) return null;
  const routines = all.filter((r) => !r.archivedAt);
  const archived = all.filter((r) => r.archivedAt);
  const lastDay = (id: string) => history.find((s) => s.routineId === id)?.localDay;

  return (
    <>
      {routines.length === 0 ? (
        <EmptyState
          title="No routines yet"
          action={
            <>
              <Button variant="primary" icon={<Plus size={20} />} onClick={() => setSheet('new')}>
                New routine
              </Button>
              {all.length === 0 && <Button onClick={() => void loadSample()}>Load sample routines</Button>}
            </>
          }
        >
          Create your first one, or load a small sample in Spanish to look around. You can remove the sample in Settings.
        </EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {routines.map((routine) => (
              <RoutineCard key={routine.id} routine={routine} lastDay={lastDay(routine.id)} onStart={() => void start(routine.id)} />
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Button className="flex-1" icon={<Plus size={20} />} onClick={() => setSheet('new')}>
              New routine
            </Button>
            {routines.length > 1 && (
              <Button icon={<ArrowDownUp size={18} />} onClick={() => setSheet('order')}>
                Reorder
              </Button>
            )}
          </div>
        </>
      )}

      {archived.length > 0 && (
        <section className="mt-8">
          <SectionTitle>Archived</SectionTitle>
          <ul>
            {archived.map((routine) => (
              <li key={routine.id} className="flex min-h-14 items-center gap-3 border-b border-line last:border-0">
                <span className="min-w-0 flex-1 text-muted [overflow-wrap:anywhere]">{routine.name}</span>
                <Button
                  variant="ghost"
                  icon={<RotateCcw size={18} />}
                  aria-label={`Restore ${routine.name}`}
                  onClick={() => void setRoutineArchived(routine.id, false)}
                >
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sheet === 'new' && (
        <NameSheet
          title="New routine"
          label="Name"
          placeholder={`DÍA ${routines.length + 1}`}
          submitLabel="Create routine"
          onClose={() => setSheet(null)}
          onSubmit={async (name) => navigate(`/gym/routines/${await createRoutine(name)}`)}
        />
      )}
      {sheet === 'order' && (
        <Sheet title="Reorder routines" onClose={() => setSheet(null)}>
          <ReorderList
            items={routines.map((r) => ({ id: r.id, label: r.name }))}
            render={(r) => <span className="font-semibold">{r.label}</span>}
            onMove={(from, to) => void reorderRoutines(moveItem(routines, from, to).map((r) => r.id))}
          />
        </Sheet>
      )}
      {dialog}
    </>
  );
}

function RoutineCard({ routine, lastDay, onStart }: { routine: Routine; lastDay?: string; onStart: () => void }) {
  return (
    <li className="relative flex items-center gap-4 rounded-card bg-surface p-4">
      <div className="min-w-0 flex-1">
        <Link
          to={`/gym/routines/${routine.id}`}
          className="heading text-xl [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-card"
        >
          {routine.name}
        </Link>
        <p className="mt-0.5 text-[15px] text-muted">
          {routineSize(routine)}
          {lastDay && `. Last ${formatDayMonthShort(lastDay)}`}
        </p>
        <SetStrip groups={routineGroups(routine)} className="mt-3 max-w-xs text-accent-text" />
      </div>
      {routine.exercises.length > 0 && (
        <button
          type="button"
          onClick={onStart}
          aria-label={`Start ${routine.name}`}
          className="relative z-10 grid size-14 shrink-0 place-items-center rounded-full bg-raised text-accent-text active:bg-line"
        >
          <Play size={22} fill="currentColor" />
        </button>
      )}
    </li>
  );
}
