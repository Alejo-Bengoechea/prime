import { Archive, ArrowDownUp, Copy, Ellipsis, Info, Minus, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, IconButton } from '@/shared/ui/Button';
import { BackLink, EmptyState, Page } from '@/shared/ui/layout';
import { NumberField } from '@/shared/ui/NumberField';
import { ReorderList } from '@/shared/ui/ReorderList';
import { MenuSheet, Sheet } from '@/shared/ui/Sheet';
import { showToast } from '@/shared/ui/toast';
import { useExercises, useLastPerformances, useRoutine } from '../data/hooks';
import * as repo from '../data/routines.repo';
import { formatSet, MUSCLE_LABELS, weightHeading } from '../domain/labels';
import { activeTarget, suggestSet, usesWeight, type LastPerformance } from '../domain/suggestions';
import type { Exercise, RoutineExercise } from '../domain/types';
import { ExerciseInfoSheet } from './ExerciseInfoSheet';
import { ExercisePicker } from './ExercisePicker';
import { EditableTitle } from './NameSheet';
import { ExerciseTile, lastLabel, routineSize, SET_GRID } from './parts';
import { useStartSession } from './useStartSession';

type OpenSheet = { kind: 'menu' | 'add' | 'order' } | { kind: 'row' | 'info'; row: RoutineExercise; exercise: Exercise } | null;

export function RoutinePage() {
  const { id = '' } = useParams();
  const routine = useRoutine(id);
  const library = useExercises();
  const last = useLastPerformances(routine?.exercises.map((e) => e.exerciseId) ?? []);
  const navigate = useNavigate();
  const { start, dialog } = useStartSession();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const close = () => setSheet(null);

  if (routine === undefined || !library || !last) return null;
  if (routine === null) {
    return (
      <Page>
        <BackLink to="/gym">Routines</BackLink>
        <EmptyState title="Routine not found">It may have been removed.</EmptyState>
      </Page>
    );
  }

  const byId = new Map(library.map((e) => [e.id, e]));
  const rows = routine.exercises.flatMap((row) => {
    const exercise = byId.get(row.exerciseId);
    return exercise ? [{ row, exercise }] : [];
  });

  async function archive(archived: boolean) {
    await repo.setRoutineArchived(id, archived);
    if (archived) {
      await navigate('/gym');
      showToast(`${routine!.name} archived`, { label: 'Undo', run: () => void repo.setRoutineArchived(id, false) });
    }
  }

  async function duplicate() {
    const copy = await repo.duplicateRoutine(id);
    if (copy) {
      await navigate(`/gym/routines/${copy}`);
      showToast('Routine duplicated');
    }
  }

  return (
    <Page>
      <div className="flex items-center justify-between">
        <BackLink to="/gym">Routines</BackLink>
        <IconButton label="Routine options" className="-mr-2" onClick={() => setSheet({ kind: 'menu' })}>
          <Ellipsis size={24} />
        </IconButton>
      </div>
      <EditableTitle value={routine.name} label="Routine name" onSave={(name) => void repo.renameRoutine(id, name)} />
      <p className="mt-1 text-muted">{routineSize(routine)}</p>

      {routine.archivedAt ? (
        <Button block className="mt-4" icon={<RotateCcw size={18} />} onClick={() => void archive(false)}>
          Restore routine
        </Button>
      ) : (
        rows.length > 0 && (
          <Button variant="primary" large block className="mt-4" icon={<Play size={20} fill="currentColor" />} onClick={() => void start(id)}>
            Start workout
          </Button>
        )
      )}

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Add the first exercise"
            action={
              <Button variant="primary" icon={<Plus size={20} />} onClick={() => setSheet({ kind: 'add' })}>
                Add exercises
              </Button>
            }
          >
            Each one starts with a single set. Add more as you need them.
          </EmptyState>
        </div>
      ) : (
        <>
          <ul className="mt-4">
            {rows.map(({ row, exercise }) => (
              <ExerciseRows
                key={row.id}
                routineId={id}
                row={row}
                exercise={exercise}
                last={last.get(exercise.id) ?? null}
                onInfo={() => setSheet({ kind: 'info', row, exercise })}
                onMenu={() => setSheet({ kind: 'row', row, exercise })}
              />
            ))}
          </ul>
          <Button block className="mt-5" icon={<Plus size={20} />} onClick={() => setSheet({ kind: 'add' })}>
            Add exercises
          </Button>
          <p className="mt-4 text-[15px] text-muted">
            Grey numbers come from your last session. Type over one to plan something different for next time.
          </p>
        </>
      )}

      {sheet?.kind === 'menu' && (
        <MenuSheet
          title={routine.name}
          onClose={close}
          items={[
            { label: 'Reorder exercises', icon: <ArrowDownUp size={20} />, disabled: rows.length < 2, onSelect: () => setSheet({ kind: 'order' }) },
            { label: 'Duplicate', icon: <Copy size={20} />, onSelect: () => void duplicate() },
            routine.archivedAt
              ? { label: 'Restore', icon: <RotateCcw size={20} />, onSelect: () => void archive(false) }
              : { label: 'Archive', icon: <Archive size={20} />, onSelect: () => void archive(true) },
          ]}
        />
      )}
      {sheet?.kind === 'row' && (
        <MenuSheet
          title={sheet.exercise.name}
          onClose={close}
          items={[
            { label: 'Details and last session', icon: <Info size={20} />, onSelect: () => setSheet({ ...sheet, kind: 'info' }) },
            { label: 'Reorder exercises', icon: <ArrowDownUp size={20} />, disabled: rows.length < 2, onSelect: () => setSheet({ kind: 'order' }) },
            {
              label: 'Remove from routine',
              icon: <Trash2 size={20} />,
              danger: true,
              onSelect: () => void repo.removeRoutineExercise(id, sheet.row.id),
            },
          ]}
        />
      )}
      {sheet?.kind === 'info' && (
        <ExerciseInfoSheet exerciseId={sheet.exercise.id} name={sheet.exercise.name} kind={sheet.exercise.kind} onClose={close} />
      )}
      {sheet?.kind === 'order' && (
        <Sheet title="Reorder exercises" onClose={close}>
          <ReorderList
            items={rows.map(({ row, exercise }) => ({ id: row.id, label: exercise.name }))}
            render={(item) => <span className="font-semibold">{item.label}</span>}
            onMove={(from, to) => void repo.moveRoutineExercise(id, from, to)}
          />
        </Sheet>
      )}
      {sheet?.kind === 'add' && (
        <ExercisePicker
          title="Add exercises"
          usedIds={routine.exercises.map((e) => e.exerciseId)}
          onClose={close}
          onPick={(ids) => {
            void repo.addRoutineExercises(id, ids);
            close();
          }}
        />
      )}
      {dialog}
    </Page>
  );
}

interface ExerciseRowsProps {
  routineId: string;
  row: RoutineExercise;
  exercise: Exercise;
  last: LastPerformance | null;
  onInfo: () => void;
  onMenu: () => void;
}

function ExerciseRows({ routineId, row, exercise, last, onInfo, onMenu }: ExerciseRowsProps) {
  const weighted = usesWeight(exercise.kind);
  const grid = SET_GRID.routine[weighted ? 'weight' : 'reps'];
  return (
    <li className="border-b border-line py-5 last:border-0" data-testid="routine-exercise">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onInfo} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <ExerciseTile exercise={exercise} />
          <span className="min-w-0">
            <span className="heading block text-[17px] [overflow-wrap:anywhere]">{exercise.name}</span>
            <span className="block text-[15px] text-muted">{last ? `Last: ${lastLabel(last)}` : MUSCLE_LABELS[exercise.primaryMuscle]}</span>
          </span>
        </button>
        <IconButton label={`${exercise.name} options`} className="-mr-2" onClick={onMenu}>
          <Ellipsis size={22} />
        </IconButton>
      </div>

      <div role="table" aria-label={`${exercise.name} sets`} className="mt-3">
        <div role="row" className={`${grid} min-h-8 text-[13px] font-medium text-faint`}>
          <span role="columnheader">Set</span>
          <span role="columnheader">Last time</span>
          {weighted && <span role="columnheader" className="text-center">{weightHeading(exercise.kind)}</span>}
          <span role="columnheader" className="text-center">Reps</span>
        </div>
        {row.sets.map((set, i) => {
          const typed = activeTarget(set, last);
          const suggested = suggestSet(i, set, last);
          const previous = last?.sets[i];
          const edit = (patch: Parameters<typeof repo.editRoutineSet>[3]) => void repo.editRoutineSet(routineId, row.id, set.id, patch);
          return (
            <div role="row" key={set.id} className={`${grid} min-h-14`} data-testid="set-row">
              <span role="cell" className="num font-semibold text-muted">{i + 1}</span>
              <span role="cell" className="num truncate text-muted">{previous ? formatSet(exercise.kind, previous) : '–'}</span>
              {weighted && (
                <span role="cell">
                  <NumberField
                    label={`${exercise.name}, set ${i + 1}, ${exercise.kind === 'added' ? 'added kilos' : 'kilos'}`}
                    value={typed.weight}
                    suggestion={suggested.weight}
                    onChange={(weight) => edit({ weight })}
                  />
                </span>
              )}
              <span role="cell">
                <NumberField
                  label={`${exercise.name}, set ${i + 1}, reps`}
                  integer
                  value={typed.reps}
                  suggestion={suggested.reps}
                  onChange={(reps) => edit({ reps })}
                />
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex gap-2">
        <IconButton
          label={`Remove last set of ${exercise.name}`}
          className="size-12 bg-raised"
          disabled={row.sets.length === 1}
          onClick={() => void repo.removeRoutineSet(routineId, row.id)}
        >
          <Minus size={20} />
        </IconButton>
        <Button className="flex-1" icon={<Plus size={20} />} aria-label={`Add set to ${exercise.name}`} onClick={() => void repo.addRoutineSet(routineId, row.id)}>
          Add set
        </Button>
      </div>
    </li>
  );
}
