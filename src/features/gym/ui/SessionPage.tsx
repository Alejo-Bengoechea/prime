import {
  ArrowDownUp, ArrowLeftRight, Check, ChevronDown, ChevronRight, Ellipsis, Info, Minus, Plus, Repeat, StickyNote, Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { formatDuration, formatElapsed } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/numbers';
import { AutoTextarea } from '@/shared/ui/AutoTextarea';
import { Button, IconButton } from '@/shared/ui/Button';
import { cx } from '@/shared/ui/cx';
import { useNow } from '@/shared/ui/hooks';
import { NumberField } from '@/shared/ui/NumberField';
import { ReorderList } from '@/shared/ui/ReorderList';
import { ConfirmSheet, MenuSheet, Sheet } from '@/shared/ui/Sheet';
import { showToast } from '@/shared/ui/toast';
import { useActiveSession, useExercises, useLastPerformances } from '../data/hooks';
import * as repo from '../data/sessions.repo';
import { formatSet, MUSCLE_LABELS, weightHeading } from '../domain/labels';
import { elapsedMs, isExerciseDone, missingField, repeatOffer, summarize } from '../domain/session';
import { usesWeight, type LastPerformance } from '../domain/suggestions';
import type { Exercise, Session, SessionExercise, SessionSet, SetValues } from '../domain/types';
import { ExerciseInfoSheet } from './ExerciseInfoSheet';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseTile, lastLabel, sessionGroups, SET_GRID, SetStrip } from './parts';

type OpenSheet =
  | { kind: 'overview' | 'order' | 'add' | 'finish' | 'discard' }
  | { kind: 'menu' | 'info' | 'replace' | 'remove' | 'removeSet'; row: SessionExercise }
  | null;

export function SessionPage() {
  const session = useActiveSession();
  const library = useExercises();
  const last = useLastPerformances(session?.exercises.map((e) => e.exerciseId) ?? []);
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  // Tras guardar, la sesión deja de estar activa antes de cambiar de página.
  const [leaving, setLeaving] = useState(false);
  const [notingId, setNotingId] = useState<string | null>(null);
  const close = () => setSheet(null);

  if (session === undefined || !library || !last) return null;
  if (session === null) return leaving ? null : <Navigate to="/gym" replace />;

  const id = session.id;
  const byId = new Map(library.map((e) => [e.id, e]));
  const summary = summarize(session);

  async function finish(note: string) {
    if (leaving) return;
    setLeaving(true);
    try {
      await repo.finishSession(id, note);
      await navigate(`/gym/history/${id}`, { replace: true, state: { justFinished: true } });
    } catch {
      setLeaving(false);
      showToast("The workout couldn't be saved. Nothing was lost, try again.");
    }
  }

  async function discard() {
    setLeaving(true);
    await repo.discardSession(id);
    await navigate('/', { replace: true });
    showToast('Workout discarded');
  }

  function jumpTo(rowId: string) {
    close();
    requestAnimationFrame(() => document.getElementById(`exercise-${rowId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <header className="sticky top-0 z-20 border-b border-line bg-bg px-4 pt-[calc(var(--safe-top)+10px)] desk:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold text-muted">{session.routineName}</h1>
            <Elapsed session={session} />
          </div>
          <Button variant="primary" onClick={() => setSheet({ kind: 'finish' })}>
            Finish
          </Button>
        </div>
        <SetStrip groups={sessionGroups(session)} className="mt-3 text-accent-text" />
        <button
          type="button"
          onClick={() => setSheet({ kind: 'overview' })}
          className="flex min-h-11 w-full items-center justify-between text-[15px] text-muted"
        >
          <span>
            {session.exercises.length === 0
              ? 'No exercises'
              : summary.exercisesPending === 0
                ? 'All exercises done'
                : `${plural(summary.exercisesPending, 'exercise')} left`}
          </span>
          <span className="num flex items-center gap-1">
            {summary.setsDone} of {plural(summary.setsTotal, 'set')}
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </button>
      </header>

      <div className="px-4 desk:px-8">
        <ul>
          {session.exercises.map((row) => (
            <ExerciseBlock
              key={row.id}
              sessionId={id}
              row={row}
              exercise={byId.get(row.exerciseId)}
              last={last.get(row.exerciseId) ?? null}
              noting={notingId === row.id}
              onOpen={(kind) => setSheet({ kind, row })}
            />
          ))}
        </ul>

        <div className="flex flex-col gap-5 py-5">
          <Button block icon={<Plus size={20} />} onClick={() => setSheet({ kind: 'add' })}>
            Add exercises
          </Button>
          <NoteField label="Workout notes" value={session.note} onChange={(note) => void repo.setSessionNote(id, note)} />
          <Button block variant="danger" onClick={() => setSheet({ kind: 'discard' })}>
            Discard workout
          </Button>
        </div>
      </div>

      {sheet?.kind === 'overview' && (
        <Sheet
          title="Exercises"
          onClose={close}
          footer={
            session.exercises.length > 1 && (
              <Button block icon={<ArrowDownUp size={18} />} onClick={() => setSheet({ kind: 'order' })}>
                Reorder
              </Button>
            )
          }
        >
          <ul>
            {session.exercises.map((row) => {
              const done = row.sets.filter((s) => s.completedAt).length;
              const complete = isExerciseDone(row);
              return (
                <li key={row.id} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => jumpTo(row.id)} className="flex min-h-15 w-full items-center gap-3 text-left">
                    <span className={cx('min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]', complete && 'text-muted')}>{row.name}</span>
                    <span className={cx('num text-[15px]', complete ? 'text-accent-text' : 'text-muted')}>
                      {done} of {row.sets.length}
                    </span>
                    {complete ? <Check size={18} className="text-accent-text" /> : <ChevronRight size={18} className="text-faint" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
      {sheet?.kind === 'order' && (
        <Sheet title="Reorder exercises" onClose={close}>
          <ReorderList
            items={session.exercises.map((e) => ({ id: e.id, label: e.name }))}
            render={(item) => <span className="font-semibold">{item.label}</span>}
            onMove={(from, to) => void repo.moveExercise(id, from, to)}
          />
        </Sheet>
      )}
      {sheet?.kind === 'add' && (
        <ExercisePicker
          title="Add exercises"
          usedIds={session.exercises.map((e) => e.exerciseId)}
          onClose={close}
          onPick={(ids) => {
            void repo.addExercises(id, ids);
            close();
          }}
        />
      )}
      {sheet?.kind === 'replace' && (
        <ExercisePicker
          title={`Swap ${sheet.row.name}`}
          single
          usedIds={session.exercises.map((e) => e.exerciseId)}
          onClose={close}
          onPick={([picked]) => {
            if (picked) void repo.replaceExercise(id, sheet.row.id, picked);
            close();
          }}
        />
      )}
      {sheet?.kind === 'info' && (
        <ExerciseInfoSheet exerciseId={sheet.row.exerciseId} name={sheet.row.name} kind={sheet.row.kind} onClose={close} />
      )}
      {sheet?.kind === 'menu' && (
        <MenuSheet
          title={sheet.row.name}
          onClose={close}
          items={[
            { label: 'Details and last session', icon: <Info size={20} />, onSelect: () => setSheet({ ...sheet, kind: 'info' }) },
            ...(sheet.row.note
              ? []
              : [{ label: 'Add note', icon: <StickyNote size={20} />, onSelect: () => setNotingId(sheet.row.id) }]),
            { label: 'Swap for another exercise', icon: <ArrowLeftRight size={20} />, onSelect: () => setSheet({ ...sheet, kind: 'replace' }) },
            {
              label: 'Reorder exercises',
              icon: <ArrowDownUp size={20} />,
              disabled: session.exercises.length < 2,
              onSelect: () => setSheet({ kind: 'order' }),
            },
            {
              label: 'Remove exercise',
              icon: <Trash2 size={20} />,
              danger: true,
              onSelect: () =>
                sheet.row.sets.some((s) => s.completedAt)
                  ? setSheet({ ...sheet, kind: 'remove' })
                  : void repo.removeExercise(id, sheet.row.id),
            },
          ]}
        />
      )}
      {sheet?.kind === 'remove' && (
        <ConfirmSheet
          title={`Remove ${sheet.row.name}?`}
          body={`You'll lose the ${plural(sheet.row.sets.filter((s) => s.completedAt).length, 'set')} you ticked for it.`}
          confirmLabel="Remove exercise"
          onClose={close}
          onConfirm={() => {
            void repo.removeExercise(id, sheet.row.id);
            close();
          }}
        />
      )}
      {sheet?.kind === 'removeSet' && (
        <ConfirmSheet
          title={`Remove set ${sheet.row.sets.length}?`}
          body={`It's already ticked: ${formatSet(sheet.row.kind, sheet.row.sets.at(-1)!)}.`}
          confirmLabel="Remove set"
          onClose={close}
          onConfirm={() => {
            void repo.removeLastSet(id, sheet.row.id);
            close();
          }}
        />
      )}
      {sheet?.kind === 'discard' && (
        <ConfirmSheet
          title="Discard this workout?"
          body={
            summary.setsDone > 0
              ? `The ${plural(summary.setsDone, 'set')} you ticked will be deleted. This can't be undone.`
              : "Nothing is ticked yet. This can't be undone."
          }
          confirmLabel="Discard workout"
          cancelLabel="Keep training"
          onClose={close}
          onConfirm={() => void discard()}
        />
      )}
      {sheet?.kind === 'finish' && (
        <FinishSheet
          session={session}
          saving={leaving}
          onClose={close}
          onFinish={(note) => void finish(note)}
          onDiscard={() => setSheet({ kind: 'discard' })}
        />
      )}
    </div>
  );
}

function Elapsed({ session }: { session: Session }) {
  const now = useNow(1000);
  return (
    <p className="display num text-[30px]" role="timer" aria-label="Workout duration" data-testid="elapsed">
      {formatElapsed(elapsedMs(session, now))}
    </p>
  );
}

interface ExerciseBlockProps {
  sessionId: string;
  row: SessionExercise;
  exercise: Exercise | undefined;
  last: LastPerformance | null;
  /** Abre el campo de notas aunque esté vacío. */
  noting: boolean;
  onOpen: (kind: 'menu' | 'info' | 'removeSet') => void;
}

function ExerciseBlock({ sessionId, row, exercise, last, noting, onOpen }: ExerciseBlockProps) {
  const weighted = usesWeight(row.kind);
  const grid = SET_GRID.session[weighted ? 'weight' : 'reps'];
  const repeat = repeatOffer(row);

  return (
    <li id={`exercise-${row.id}`} data-testid="session-exercise" className="border-b border-line py-5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onOpen('info')} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <ExerciseTile exercise={exercise ?? { name: row.name, mediaId: null }} />
          <span className="min-w-0">
            <span className="heading block text-lg [overflow-wrap:anywhere]">{row.name}</span>
            <span className="block text-[15px] text-muted">
              {last ? `Last: ${lastLabel(last)}` : `${MUSCLE_LABELS[row.primaryMuscle]}, first time`}
            </span>
          </span>
        </button>
        <IconButton label={`${row.name} options`} className="-mr-2" onClick={() => onOpen('menu')}>
          <Ellipsis size={22} />
        </IconButton>
      </div>
      {last?.note && <p className="mt-2 text-[15px] whitespace-pre-line text-muted">Last note: {last.note}</p>}

      <div role="table" aria-label={`${row.name} sets`} className="mt-3">
        <div role="row" className={`${grid} min-h-7 px-1 text-[13px] font-medium text-faint`}>
          <span role="columnheader">Set</span>
          <span role="columnheader">Last time</span>
          {weighted && <span role="columnheader" className="text-center">{weightHeading(row.kind)}</span>}
          <span role="columnheader" className="text-center">Reps</span>
          <span role="columnheader" className="sr-only">Done</span>
        </div>
        {row.sets.map((set, i) => (
          <SetRow key={set.id} sessionId={sessionId} row={row} set={set} index={i} previous={last?.sets[i] ?? null} grid={grid} />
        ))}
      </div>

      <div className="mt-2 flex gap-2">
        <IconButton
          label={`Remove last set of ${row.name}`}
          className="size-12 bg-raised"
          disabled={row.sets.length === 1}
          onClick={() => (row.sets.at(-1)!.completedAt ? onOpen('removeSet') : void repo.removeLastSet(sessionId, row.id))}
        >
          <Minus size={20} />
        </IconButton>
        <Button
          className="flex-1 px-3 whitespace-nowrap"
          icon={<Plus size={20} />}
          aria-label={`Add set to ${row.name}`}
          onClick={() => void repo.addSet(sessionId, row.id)}
        >
          Add set
        </Button>
        {repeat && (
          <Button
            className="num flex-1 px-3 whitespace-nowrap text-accent-text"
            icon={<Repeat size={18} />}
            aria-label={`Repeat ${formatSet(row.kind, repeat.values)} for ${row.name}`}
            onClick={() => void repo.repeatSet(sessionId, row.id)}
          >
            {formatSet(row.kind, repeat.values)}
          </Button>
        )}
      </div>
      {(row.note || noting) && (
        <div className="mt-3">
          <NoteField
            label={`Notes for ${row.name}`}
            hideLabel
            autoFocus={noting && !row.note}
            value={row.note}
            onChange={(note) => void repo.setExerciseNote(sessionId, row.id, note)}
          />
        </div>
      )}
    </li>
  );
}

interface SetRowProps {
  sessionId: string;
  row: SessionExercise;
  set: SessionSet;
  index: number;
  previous: { weight: number | null; reps: number | null } | null;
  grid: string;
}

function SetRow({ sessionId, row, set, index, previous, grid }: SetRowProps) {
  const weightRef = useRef<HTMLInputElement>(null);
  const repsRef = useRef<HTMLInputElement>(null);
  // Lo último enviado a guardar. `set` puede ir un instante por detrás si se
  // marca la serie justo después de escribir.
  const sent = useRef<SetValues>({ weight: null, reps: null });
  const done = !!set.completedAt;
  const n = index + 1;

  function toggle() {
    if (done) {
      void repo.uncompleteSet(sessionId, row.id, set.id);
      return;
    }
    const latest = { weight: sent.current.weight ?? set.weight, reps: sent.current.reps ?? set.reps };
    const missing = missingField({ ...set, ...latest }, row.kind);
    if (missing) {
      (missing === 'weight' ? weightRef : repsRef).current?.focus();
      showToast(missing === 'weight' ? 'Enter the kilos first' : 'Enter the reps first');
      return;
    }
    void repo.completeSet(sessionId, row.id, set.id);
  }

  function edit(patch: Partial<SetValues>) {
    Object.assign(sent.current, patch);
    void repo.editSet(sessionId, row.id, set.id, patch);
  }

  const field = done ? 'bg-transparent' : '';
  return (
    <div
      role="row"
      data-testid="set-row"
      data-done={done}
      className={cx(grid, 'min-h-15 rounded-control px-1 transition-colors duration-150', done && 'bg-accent/16')}
    >
      <span role="cell" className={cx('num pl-1 font-semibold', done ? 'text-text' : 'text-muted')}>{n}</span>
      <span role="cell" className="num truncate text-muted">{previous ? formatSet(row.kind, previous) : '–'}</span>
      {usesWeight(row.kind) && (
        <span role="cell">
          <NumberField
            ref={weightRef}
            label={`${row.name}, set ${n}, ${row.kind === 'added' ? 'added kilos' : 'kilos'}`}
            value={set.weight}
            suggestion={set.suggested.weight}
            className={field}
            onChange={(weight) => edit({ weight })}
          />
        </span>
      )}
      <span role="cell">
        <NumberField
          ref={repsRef}
          label={`${row.name}, set ${n}, reps`}
          integer
          value={set.reps}
          suggestion={set.suggested.reps}
          className={field}
          onChange={(reps) => edit({ reps })}
        />
      </span>
      <span role="cell">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${row.name}, set ${n} done`}
          onClick={toggle}
          className={cx(
            'grid h-12 w-full place-items-center rounded-control',
            done ? 'tick-in bg-accent text-accent-ink' : 'bg-raised text-muted active:bg-line',
          )}
        >
          <Check size={24} strokeWidth={3} />
        </button>
      </span>
    </div>
  );
}

interface NoteFieldProps {
  label: string;
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}

function NoteField({ label, hideLabel, value, onChange, autoFocus }: NoteFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex flex-col gap-2">
      <span className={hideLabel ? 'sr-only' : 'font-semibold'}>{label}</span>
      <AutoTextarea
        autoFocus={autoFocus}
        value={draft ?? value}
        placeholder={hideLabel ? 'Notes' : 'How did it go?'}
        onFocus={() => setDraft(value)}
        onChange={(e) => {
          setDraft(e.target.value);
          onChange(e.target.value);
        }}
        onBlur={() => setDraft(null)}
        className="min-h-20 rounded-control bg-raised px-4 py-3 placeholder:text-faint"
      />
    </label>
  );
}

interface FinishSheetProps {
  session: Session;
  saving: boolean;
  onFinish: (note: string) => void;
  onDiscard: () => void;
  onClose: () => void;
}

function FinishSheet({ session, saving, onFinish, onDiscard, onClose }: FinishSheetProps) {
  const now = useNow(1000);
  const [note, setNote] = useState(session.note);
  const summary = summarize(session);
  const pending = summary.setsTotal - summary.setsDone;

  if (summary.setsDone === 0) {
    return (
      <Sheet
        title="Nothing ticked yet"
        onClose={onClose}
        footer={
          <>
            <Button variant="primary" large block onClick={onClose}>
              Keep training
            </Button>
            <Button variant="danger" block onClick={onDiscard}>
              Discard workout
            </Button>
          </>
        }
      >
        <p className="text-muted">Tick at least one set to save this workout.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={`Finish ${session.routineName}?`}
      onClose={onClose}
      footer={
        <Button variant="primary" large block disabled={saving} onClick={() => onFinish(note)}>
          Finish workout
        </Button>
      }
    >
      <SummaryStats duration={formatDuration(elapsedMs(session, now))} summary={summary} />
      {pending > 0 && (
        <p className="mt-4 rounded-control bg-raised px-4 py-3 text-[15px]">
          {pending === 1 ? "1 set isn't ticked. It won't count." : `${pending} sets aren't ticked. They won't count.`}
        </p>
      )}
      <label className="mt-5 flex flex-col gap-2">
        <span className="font-semibold">Workout notes</span>
        <AutoTextarea
          value={note}
          placeholder="How did it go?"
          onChange={(e) => {
            setNote(e.target.value);
            void repo.setSessionNote(session.id, e.target.value);
          }}
          className="min-h-20 rounded-control bg-raised px-4 py-3 placeholder:text-faint"
        />
      </label>
    </Sheet>
  );
}

export function SummaryStats({ duration, summary }: { duration: string; summary: ReturnType<typeof summarize> }) {
  const stats = [
    { label: 'Duration', value: duration },
    { label: 'Sets', value: summary.setsDone },
    { label: 'Reps', value: summary.repsDone },
    { label: 'Exercises', value: summary.exercisesPerformed },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col-reverse">
          <dt className="text-[15px] text-muted">{s.label}</dt>
          <dd className="heading num text-2xl">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
