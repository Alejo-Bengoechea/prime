import { Sheet } from '@/shared/ui/Sheet';
import { useExercise, useLastPerformance } from '../data/hooks';
import { MUSCLE_LABELS } from '../domain/labels';
import type { ExerciseKind, Muscle } from '../domain/types';
import { ExerciseMedia, LastSets } from './parts';

interface Props {
  exerciseId: string;
  /** Nombre y datos con los que se está mostrando, por si la ficha cambió. */
  name: string;
  kind: ExerciseKind;
  onClose: () => void;
}

export function muscleLine(primary: Muscle, secondary: Muscle[]): string {
  return [primary, ...secondary].map((m) => MUSCLE_LABELS[m]).join(', ');
}

export function ExerciseInfoSheet({ exerciseId, name, kind, onClose }: Props) {
  const exercise = useExercise(exerciseId);
  const last = useLastPerformance(exerciseId);
  return (
    <Sheet title={name} onClose={onClose}>
      {exercise && (
        <>
          <p className="-mt-1 mb-4 text-muted">{muscleLine(exercise.primaryMuscle, exercise.secondaryMuscles)}</p>
          <ExerciseMedia exercise={exercise} />
        </>
      )}
      <h3 className="heading mt-6 mb-1 text-[17px]">Last session</h3>
      {last ? <LastSets last={last} kind={kind} /> : last === null && <p className="text-muted">Not logged yet.</p>}
    </Sheet>
  );
}
