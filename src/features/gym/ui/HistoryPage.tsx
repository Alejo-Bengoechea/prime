import { Link } from 'react-router';
import { formatDayMonthShort, formatDuration, formatMonthYear, formatWeekdayShort } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/numbers';
import { EmptyState, SectionTitle } from '@/shared/ui/layout';
import { useHistory } from '../data/hooks';
import { elapsedMs, summarize } from '../domain/session';
import type { Session } from '../domain/types';
import { sessionGroups, SetStrip } from './parts';

export function HistoryPage() {
  const history = useHistory();
  if (!history) return null;
  if (history.length === 0) {
    return <EmptyState title="No workouts yet">Finished workouts are saved here with every set you ticked.</EmptyState>;
  }

  const months = new Map<string, Session[]>();
  for (const session of history) {
    const month = session.localDay.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), session]);
  }

  return (
    <div className="flex flex-col gap-6">
      {[...months].map(([month, sessions]) => (
        <section key={month}>
          <SectionTitle>{formatMonthYear(`${month}-01`)}</SectionTitle>
          <ul>
            {sessions.map((s) => (
              <li key={s.id} className="border-b border-line last:border-0">
                <SessionLink session={s} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function SessionLink({ session }: { session: Session }) {
  return (
    <Link to={`/gym/history/${session.id}`} className="block py-3">
      <span className="flex items-baseline justify-between gap-3">
        <span className="heading min-w-0 text-[17px] [overflow-wrap:anywhere]">{session.routineName}</span>
        <span className="num shrink-0 text-[15px] text-muted">
          {formatWeekdayShort(session.localDay)} {formatDayMonthShort(session.localDay)}
        </span>
      </span>
      <span className="num mt-0.5 block text-[15px] text-muted">
        {formatDuration(elapsedMs(session, 0))}, {plural(summarize(session).setsDone, 'set')}
      </span>
      <SetStrip groups={sessionGroups(session)} className="mt-2.5 h-1.5 text-accent-text" />
    </Link>
  );
}
