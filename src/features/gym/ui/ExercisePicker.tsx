import { Check, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { plural } from '@/shared/lib/numbers';
import { matches } from '@/shared/lib/text';
import { Button } from '@/shared/ui/Button';
import { cx } from '@/shared/ui/cx';
import { Sheet } from '@/shared/ui/Sheet';
import { useExercises } from '../data/hooks';
import { MUSCLE_LABELS } from '../domain/labels';
import { MUSCLES, type Exercise, type Muscle } from '../domain/types';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseTile } from './parts';

export function useExerciseFilter(exercises: Exercise[] | undefined) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const available = MUSCLES.filter((m) => exercises?.some((e) => e.primaryMuscle === m));
  const filtered = exercises?.filter((e) => (!muscle || e.primaryMuscle === muscle) && matches(e.name, query));
  return { query, setQuery, muscle, setMuscle, available, filtered };
}

export function ExerciseSearch({ filter }: { filter: ReturnType<typeof useExerciseFilter> }) {
  const { query, setQuery, muscle, setMuscle, available } = filter;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex h-12 items-center gap-3 rounded-control bg-raised px-4 has-focus-visible:outline-2 has-focus-visible:outline-accent-text">
        <Search size={18} className="text-faint" aria-hidden="true" />
        <input
          type="search"
          aria-label="Search exercises"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
        />
      </label>
      {available.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Filter by muscle">
          {[null, ...available].map((m) => (
            <button
              key={m ?? 'all'}
              type="button"
              aria-pressed={muscle === m}
              onClick={() => setMuscle(m)}
              className={cx(
                'min-h-11 shrink-0 rounded-control border px-3.5 text-[15px] font-medium',
                muscle === m ? 'border-text bg-text text-bg' : 'border-line text-muted',
              )}
            >
              {m ? MUSCLE_LABELS[m] : 'All'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface PickerProps {
  title: string;
  /** Los que ya están en la rutina o la sesión. */
  usedIds: string[];
  /** Con `single`, un toque elige y cierra. */
  single?: boolean;
  onPick: (ids: string[]) => void;
  onClose: () => void;
}

export function ExercisePicker({ title, usedIds, single, onPick, onClose }: PickerProps) {
  const exercises = useExercises()?.filter((e) => !e.archivedAt);
  const filter = useExerciseFilter(exercises);
  const [picked, setPicked] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const name = filter.query.trim();

  function choose(id: string) {
    if (single) onPick([id]);
    else setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  return (
    <>
      <Sheet
        title={title}
        onClose={onClose}
        toolbar={<ExerciseSearch filter={filter} />}
        footer={
          !single && (
            <Button variant="primary" large block disabled={picked.length === 0} onClick={() => onPick(picked)}>
              {picked.length === 0 ? 'Add exercises' : `Add ${plural(picked.length, 'exercise')}`}
            </Button>
          )
        }
      >
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex min-h-16 w-full items-center gap-3 border-b border-line text-left font-semibold text-accent-text"
        >
          <span className="grid size-12 place-items-center rounded-control bg-raised">
            <Plus size={22} />
          </span>
          <span className="min-w-0 truncate">{name ? `Create “${name}”` : 'New exercise'}</span>
        </button>
        <ul>
          {filter.filtered?.map((exercise) => {
            const used = usedIds.includes(exercise.id);
            const selected = picked.includes(exercise.id);
            return (
              <li key={exercise.id} className="border-b border-line last:border-0">
                <button
                  type="button"
                  disabled={used}
                  aria-pressed={single ? undefined : selected}
                  onClick={() => choose(exercise.id)}
                  className="flex min-h-16 w-full items-center gap-3 py-2 text-left disabled:opacity-50"
                >
                  <ExerciseTile exercise={exercise} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{exercise.name}</span>
                    <span className="block text-[15px] text-muted">
                      {used ? 'Already added' : MUSCLE_LABELS[exercise.primaryMuscle]}
                    </span>
                  </span>
                  {!single && !used && (
                    <span
                      className={cx(
                        'grid size-7 place-items-center rounded-lg border-2',
                        selected ? 'border-accent bg-accent text-accent-ink' : 'border-line text-transparent',
                      )}
                    >
                      <Check size={18} strokeWidth={3} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {filter.filtered?.length === 0 && exercises!.length > 0 && (
          <p className="py-6 text-muted">No exercise matches. You can create it above.</p>
        )}
      </Sheet>
      {creating && (
        <ExerciseForm
          initialName={name}
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            setCreating(false);
            filter.setQuery('');
            filter.setMuscle(null);
            choose(id);
          }}
        />
      )}
    </>
  );
}
