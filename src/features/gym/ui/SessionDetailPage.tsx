import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { formatClock, formatDuration, formatFullDay } from '@/shared/lib/dates';
import { Bolt } from '@/shared/ui/Bolt';
import { Button } from '@/shared/ui/Button';
import { BackLink, EmptyState, Page } from '@/shared/ui/layout';
import { ConfirmSheet } from '@/shared/ui/Sheet';
import { showToast } from '@/shared/ui/toast';
import { useSession } from '../data/hooks';
import { deleteFinishedSession } from '../data/sessions.repo';
import { formatSetLong } from '../domain/labels';
import { elapsedMs, summarize } from '../domain/session';
import { sessionGroups, SetStrip } from './parts';
import { SummaryStats } from './SessionPage';

/** Resumen al terminar y, después, ficha de la sesión en el historial. */
export function SessionDetailPage() {
  const { id = '' } = useParams();
  const session = useSession(id);
  const navigate = useNavigate();
  const justFinished = !!(useLocation().state as { justFinished?: boolean } | null)?.justFinished;
  const [deleting, setDeleting] = useState(false);

  if (session === undefined) return null;
  if (session === null || !session.finishedAt) {
    return (
      <Page>
        <BackLink to="/gym/history">History</BackLink>
        <EmptyState title="Workout not found">It may have been deleted.</EmptyState>
      </Page>
    );
  }

  const clock = `${formatClock(session.startedAt, session.timeZone)} to ${formatClock(session.finishedAt, session.timeZone)}`;

  return (
    <Page>
      {justFinished ? (
        <Bolt className="tick-in mt-4 mb-3 size-14 text-accent-text" />
      ) : (
        <BackLink to="/gym/history">History</BackLink>
      )}
      <h1 className="display text-[34px]">
        {session.routineName}
        {justFinished && ' done'}
      </h1>
      <p className="mt-2 text-muted">
        {formatFullDay(session.localDay)}, {clock}
      </p>
      <SetStrip groups={sessionGroups(session)} className="my-5 text-accent-text" />
      <SummaryStats duration={formatDuration(elapsedMs(session, 0))} summary={summarize(session)} />
      {justFinished && (
        <Button variant="primary" large block className="mt-6" onClick={() => void navigate('/')}>
          Back to Home
        </Button>
      )}
      {session.note && <p className="mt-5 rounded-card bg-surface p-4 whitespace-pre-line">{session.note}</p>}

      <ul className="mt-4">
        {session.exercises.map((exercise) => (
          <li key={exercise.id} className="border-b border-line py-4 last:border-0" data-testid="history-exercise">
            <h2 className="heading text-[17px] [overflow-wrap:anywhere]">{exercise.name}</h2>
            {exercise.sets.every((s) => !s.completedAt) && <p className="mt-1 text-faint">Not done</p>}
            <ol className="mt-1">
              {exercise.sets.some((s) => s.completedAt) && exercise.sets.map((set, i) => (
                <li key={set.id} className="num flex min-h-9 items-center gap-4">
                  <span className="w-4 text-faint">{i + 1}</span>
                  {set.completedAt ? (
                    <>
                      <span className="flex-1 font-semibold">{formatSetLong(exercise.kind, set)}</span>
                      <Check size={18} className="text-accent-text" aria-label="Done" />
                    </>
                  ) : (
                    <span className="flex-1 text-faint">Not done</span>
                  )}
                </li>
              ))}
            </ol>
            {exercise.note && <p className="mt-1 text-[15px] whitespace-pre-line text-muted">{exercise.note}</p>}
          </li>
        ))}
      </ul>

      {!justFinished && (
        <Button block variant="danger" className="mt-4" icon={<Trash2 size={18} />} onClick={() => setDeleting(true)}>
          Delete workout
        </Button>
      )}
      {deleting && (
        <ConfirmSheet
          title="Delete this workout?"
          body="It will leave your history, and its sets will stop being used as suggestions."
          confirmLabel="Delete workout"
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await deleteFinishedSession(id);
            await navigate('/gym/history', { replace: true });
            showToast('Workout deleted');
          }}
        />
      )}
    </Page>
  );
}
