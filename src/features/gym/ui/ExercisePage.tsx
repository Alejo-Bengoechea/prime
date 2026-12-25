import { Archive, Pencil, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '@/shared/ui/Button';
import { BackLink, EmptyState, Page, SectionTitle } from '@/shared/ui/layout';
import { showToast } from '@/shared/ui/toast';
import { setExerciseArchived } from '../data/exercises.repo';
import { useExercise, useLastPerformance } from '../data/hooks';
import { KIND_LABELS, MUSCLE_LABELS } from '../domain/labels';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseMedia, LastSets } from './parts';

export function ExercisePage() {
  const { id = '' } = useParams();
  const exercise = useExercise(id);
  const last = useLastPerformance(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  if (exercise === undefined) return null;
  if (exercise === null) {
    return (
      <Page>
        <BackLink to="/gym/exercises">Exercises</BackLink>
        <EmptyState title="Exercise not found">It may have been removed.</EmptyState>
      </Page>
    );
  }

  async function archive() {
    await setExerciseArchived(id, true);
    await navigate('/gym/exercises');
    showToast(`${exercise!.name} archived`, { label: 'Undo', run: () => void setExerciseArchived(id, false) });
  }

  return (
    <Page>
      <BackLink to="/gym/exercises">Exercises</BackLink>
      <h1 className="display mb-4 text-[30px]">{exercise.name}</h1>
      <ExerciseMedia exercise={exercise} />
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted">Main muscle</dt>
        <dd className="font-semibold">{MUSCLE_LABELS[exercise.primaryMuscle]}</dd>
        {exercise.secondaryMuscles.length > 0 && (
          <>
            <dt className="text-muted">Secondary</dt>
            <dd className="font-semibold">{exercise.secondaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ')}</dd>
          </>
        )}
        <dt className="text-muted">You log</dt>
        <dd className="font-semibold">{KIND_LABELS[exercise.kind].label}</dd>
      </dl>

      <section className="mt-6">
        <SectionTitle>Last session</SectionTitle>
        {last ? <LastSets last={last} kind={exercise.kind} /> : last === null && <p className="text-muted">Not logged yet.</p>}
      </section>

      <div className="mt-8 flex gap-2">
        <Button className="flex-1" icon={<Pencil size={18} />} onClick={() => setEditing(true)}>
          Edit
        </Button>
        {exercise.archivedAt ? (
          <Button className="flex-1" icon={<RotateCcw size={18} />} onClick={() => void setExerciseArchived(id, false)}>
            Restore
          </Button>
        ) : (
          <Button className="flex-1" icon={<Archive size={18} />} onClick={() => void archive()}>
            Archive
          </Button>
        )}
      </div>
      <p className="mt-3 text-[15px] text-muted">Archiving hides it from the list. Routines and history that use it keep it.</p>

      {editing && <ExerciseForm exercise={exercise} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
    </Page>
  );
}
