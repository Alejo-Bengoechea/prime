import { Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/shared/ui/Button';
import { EmptyState, SectionTitle } from '@/shared/ui/layout';
import { setExerciseArchived } from '../data/exercises.repo';
import { useExercises } from '../data/hooks';
import { KIND_LABELS, MUSCLE_LABELS } from '../domain/labels';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseSearch, useExerciseFilter } from './ExercisePicker';
import { ExerciseTile } from './parts';

export function ExercisesPage() {
  const all = useExercises();
  const current = all?.filter((e) => !e.archivedAt);
  const filter = useExerciseFilter(current);
  const [creating, setCreating] = useState(false);

  if (!all || !current) return null;
  const archived = all.filter((e) => e.archivedAt);

  return (
    <>
      {current.length === 0 ? (
        <EmptyState
          title="No exercises yet"
          action={
            <Button variant="primary" icon={<Plus size={20} />} onClick={() => setCreating(true)}>
              New exercise
            </Button>
          }
        >
          Create them here or while you build a routine. Every routine can reuse them.
        </EmptyState>
      ) : (
        <>
          <ExerciseSearch filter={filter} />
          <Button block className="mt-3" icon={<Plus size={20} />} onClick={() => setCreating(true)}>
            New exercise
          </Button>
          <ul className="mt-2">
            {filter.filtered!.map((exercise) => (
              <li key={exercise.id} className="border-b border-line last:border-0">
                <Link to={`/gym/exercises/${exercise.id}`} className="flex min-h-18 items-center gap-3">
                  <ExerciseTile exercise={exercise} />
                  <span className="min-w-0">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{exercise.name}</span>
                    <span className="block text-[15px] text-muted">
                      {MUSCLE_LABELS[exercise.primaryMuscle]}
                      {exercise.kind !== 'weight' && `, ${KIND_LABELS[exercise.kind].label.toLowerCase()}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {filter.filtered!.length === 0 && <p className="py-6 text-muted">No exercise matches your search.</p>}
        </>
      )}

      {archived.length > 0 && (
        <section className="mt-8">
          <SectionTitle>Archived</SectionTitle>
          <ul>
            {archived.map((exercise) => (
              <li key={exercise.id} className="flex min-h-14 items-center gap-3 border-b border-line last:border-0">
                <Link to={`/gym/exercises/${exercise.id}`} className="flex min-h-11 min-w-0 flex-1 items-center text-muted">
                  {exercise.name}
                </Link>
                <Button
                  variant="ghost"
                  icon={<RotateCcw size={18} />}
                  aria-label={`Restore ${exercise.name}`}
                  onClick={() => void setExerciseArchived(exercise.id, false)}
                >
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {creating && (
        <ExerciseForm
          initialName={filter.query.trim()}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            filter.setQuery('');
            filter.setMuscle(null);
          }}
        />
      )}
    </>
  );
}
