import { CalendarCog, ChevronLeft, ChevronRight, Moon, Play, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  addDays, formatDayMonth, formatDayMonthShort, formatElapsed, formatFullDay, formatWeekday, isCalendarDay, relativeDay, weekOf, type CalendarDay,
} from '@/shared/lib/dates';
import { plural } from '@/shared/lib/numbers';
import { Bolt } from '@/shared/ui/Bolt';
import { Button, IconButton } from '@/shared/ui/Button';
import { cx } from '@/shared/ui/cx';
import { useNow } from '@/shared/ui/hooks';
import { EmptyState, Page, SectionTitle } from '@/shared/ui/layout';
import { useActiveSession, useHistory, useRoutines, useSchedule, useToday } from '@/features/gym/data/hooks';
import { loadSample } from '@/features/gym/data/sample';
import { planForDay, projectDays, type DayPlan } from '@/features/gym/domain/schedule';
import { elapsedMs, summarize } from '@/features/gym/domain/session';
import type { Routine, Session } from '@/features/gym/domain/types';
import { SessionLink } from '@/features/gym/ui/HistoryPage';
import { routineGroups, sessionGroups, SetStrip } from '@/features/gym/ui/parts';
import { useStartSession } from '@/features/gym/ui/useStartSession';
import { DaySheet } from './DaySheet';

export function HomePage() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const requested = params.get('day');
  const day = isCalendarDay(requested) ? requested : today;
  const select = (next: CalendarDay) => setParams(next === today ? {} : { day: next }, { replace: true });

  const schedule = useSchedule(today);
  const routines = useRoutines();
  const history = useHistory();
  const active = useActiveSession();
  const { start, dialog } = useStartSession();
  const [choosing, setChoosing] = useState(false);

  if (!schedule || !routines || !history || active === undefined) return null;

  const byId = new Map(routines.map((r) => [r.id, r]));
  const week = weekOf(day);
  const plan = planForDay(schedule, day);
  const doneOn = (date: CalendarDay) => history.filter((s) => s.localDay === date);
  const done = doneOn(day);
  const usable = routines.filter((r) => !r.archivedAt);

  const upcoming = [...projectDays(schedule, addDays(today, 4))].filter(([date, p]) => date > today && p.kind !== 'none').slice(0, 3);
  const lastSession = history[0];

  return (
    <Page wide>
      <header className="flex min-h-12 items-center justify-between desk:hidden">
        <p className="flex items-center gap-2">
          <Bolt className="size-7 text-accent-text" />
          <span className="heading text-xl">Prime</span>
        </p>
        <Link to="/settings" aria-label="Settings" className="-mr-2 grid size-11 place-items-center rounded-control text-muted hover:text-text">
          <Settings size={22} />
        </Link>
      </header>

      <WeekPicker week={week} day={day} today={today} onSelect={select} describe={(date) => describeDay(date, doneOn(date), planForDay(schedule, date), byId)} />

      <div className="mt-5 grid gap-x-10 gap-y-7 desk:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="day-title" className="flex min-w-0 flex-col gap-4">
          <h1 id="day-title" className="display text-[32px]">
            {day === today ? 'Today' : formatWeekday(day)}
            <span className="block pt-1.5 text-base font-medium tracking-normal text-muted [font-stretch:100%]">
              {day === today ? formatFullDay(day) : formatDayMonth(day)}
            </span>
          </h1>

          {active && <ActiveSlab session={active} />}
          {done.map((s) => (
            <div key={s.id} className="rounded-card bg-surface px-4 py-1">
              <SessionLink session={s} />
            </div>
          ))}
          {!active && (
            <DayCard
              day={day}
              today={today}
              plan={plan}
              done={done}
              routine={plan.kind === 'routine' ? byId.get(plan.routineId) : undefined}
              hasRoutines={usable.length > 0}
              isNew={routines.length === 0}
              hasPlan={!!schedule.plan}
              onStart={(id) => void start(id)}
              onChange={() => setChoosing(true)}
            />
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-7">
          {upcoming.length > 0 && (
            <section>
              <SectionTitle action={<Link to="/gym/plan" className="flex min-h-11 items-center font-medium text-muted hover:text-text">Plan</Link>}>
                Coming up
              </SectionTitle>
              <ul>
                {upcoming.map(([date, p]) => (
                  <li key={date} className="border-b border-line last:border-0">
                    <button type="button" onClick={() => select(date)} className="flex min-h-13 w-full items-center justify-between gap-4 text-left">
                      <span className="text-muted">{relativeDay(date, today)}</span>
                      <span className={cx('min-w-0 truncate', p.kind === 'routine' ? 'font-semibold' : 'text-muted')}>{planName(p, byId)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {lastSession && lastSession.localDay !== day && (
            <section>
              <SectionTitle>Last workout</SectionTitle>
              <SessionLink session={lastSession} />
            </section>
          )}
          <p className="text-[15px] text-faint">Meals, nutrition and body weight aren't tracked yet. They'll show up here when Food is ready.</p>
        </div>
      </div>

      {choosing && (
        <DaySheet
          day={day}
          title={day === today ? 'Today' : formatFullDay(day)}
          routines={usable}
          assigned={schedule.assignments.some((a) => a.date === day)}
          hasPlan={!!schedule.plan}
          onClose={() => setChoosing(false)}
        />
      )}
      {dialog}
    </Page>
  );
}

function planName(plan: DayPlan, routines: Map<string, Routine>): string {
  if (plan.kind === 'rest') return 'Rest';
  if (plan.kind === 'routine') return routines.get(plan.routineId)?.name ?? '';
  return 'Nothing planned';
}

interface DayStatus {
  mark: 'done' | 'planned' | 'rest' | 'none';
  text: string;
}

function describeDay(date: CalendarDay, done: Session[], plan: DayPlan, routines: Map<string, Routine>): DayStatus {
  const name = formatFullDay(date);
  if (done.length > 0) return { mark: 'done', text: `${name}, ${done.map((s) => s.routineName).join(', ')} done` };
  if (plan.kind === 'none') return { mark: 'none', text: name };
  return { mark: plan.kind === 'rest' ? 'rest' : 'planned', text: `${name}, ${planName(plan, routines)}${plan.kind === 'rest' ? '' : ' planned'}` };
}

interface WeekPickerProps {
  week: CalendarDay[];
  day: CalendarDay;
  today: CalendarDay;
  onSelect: (day: CalendarDay) => void;
  describe: (day: CalendarDay) => DayStatus;
}

function WeekPicker({ week, day, today, onSelect, describe }: WeekPickerProps) {
  return (
    <section aria-label="Week" className="mt-2">
      <div className="-mx-2 flex items-center justify-between">
        <IconButton label="Previous week" onClick={() => onSelect(addDays(day, -7))}>
          <ChevronLeft size={22} />
        </IconButton>
        <button type="button" onClick={() => onSelect(today)} disabled={day === today} className="num min-h-11 px-3 text-[15px] font-medium text-muted enabled:text-accent-text">
          {day === today ? `${formatDayMonthShort(week[0]!)} to ${formatDayMonthShort(week[6]!)}` : 'Go to today'}
        </button>
        <IconButton label="Next week" onClick={() => onSelect(addDays(day, 7))}>
          <ChevronRight size={22} />
        </IconButton>
      </div>
      <ul className="-mx-1 grid grid-cols-7">
        {week.map((date) => {
          const { mark, text } = describe(date);
          return (
            <li key={date}>
              <button
                type="button"
                onClick={() => onSelect(date)}
                aria-pressed={date === day}
                aria-current={date === today ? 'date' : undefined}
                className={cx('flex w-full flex-col items-center gap-1 rounded-control py-2.5', date === day ? 'bg-raised' : 'active:bg-surface')}
              >
                <span className="sr-only">{text}</span>
                <span aria-hidden="true" className={cx('text-[13px] font-medium', date === day ? 'text-muted' : 'text-faint')}>{formatWeekday(date)[0]}</span>
                <span aria-hidden="true" className={cx('num text-lg leading-6 font-semibold', date === today && 'text-accent-text')}>{Number(date.slice(8))}</span>
                <span className="grid h-2.5 w-6 place-items-center text-accent-text">
                  {mark === 'done' && <span className="h-2 w-5 rounded-[2px] bg-current" />}
                  {mark === 'planned' && <span className="h-2 w-5 rounded-[2px] border-[1.5px] border-current opacity-70" />}
                  {mark === 'rest' && <span className="h-0.5 w-2 rounded-full bg-faint" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function slabTitleSize(name: string): string {
  if (name.length <= 9) return 'text-[52px]';
  return name.length <= 18 ? 'text-[38px]' : 'text-[28px]';
}

function ActiveSlab({ session }: { session: Session }) {
  const now = useNow(1000);
  const navigate = useNavigate();
  const { setsDone, setsTotal, exercisesPending } = summarize(session);
  return (
    <div className="rounded-slab bg-accent p-5 text-accent-ink">
      <p className="num flex justify-between gap-4 font-semibold">
        <span>In progress</span>
        <span>{formatElapsed(elapsedMs(session, now))}</span>
      </p>
      <p className={cx('display mt-3', slabTitleSize(session.routineName))}>{session.routineName}</p>
      <SetStrip groups={sessionGroups(session)} className="mt-5 h-2.5" />
      <p className="num mt-3 font-medium">
        {setsDone} of {plural(setsTotal, 'set')}, {exercisesPending === 0 ? 'all exercises done' : `${plural(exercisesPending, 'exercise')} left`}
      </p>
      <Button variant="ink" large block className="mt-5" onClick={() => void navigate('/gym/session')}>
        Continue workout
      </Button>
    </div>
  );
}

interface DayCardProps {
  day: CalendarDay;
  today: CalendarDay;
  plan: DayPlan;
  routine: Routine | undefined;
  done: Session[];
  hasRoutines: boolean;
  isNew: boolean;
  hasPlan: boolean;
  onStart: (routineId: string) => void;
  onChange: () => void;
}

function DayCard({ day, today, plan, routine, done, hasRoutines, isNew, hasPlan, onStart, onChange }: DayCardProps) {
  const navigate = useNavigate();
  const past = day < today;

  if (isNew && day === today) {
    return (
      <EmptyState
        title="Set up your first routine"
        action={
          <>
            <Button variant="primary" onClick={() => void navigate('/gym')}>
              Go to Gym
            </Button>
            <Button onClick={() => void loadSample()}>Load sample routines</Button>
          </>
        }
      >
        Create one with your own exercises, or load a small sample in Spanish to look around. You can remove the sample in Settings.
      </EmptyState>
    );
  }

  const fulfilled = plan.kind === 'routine' && done.some((s) => s.routineId === plan.routineId);

  if (past) {
    if (done.length > 0) return null;
    return (
      <div className="rounded-card bg-surface p-5">
        <p className="heading text-lg">No workout logged</p>
        {plan.kind === 'routine' && <p className="mt-1 text-muted">{routine?.name} was assigned to this day.</p>}
        {plan.kind === 'rest' && <p className="mt-1 text-muted">Rest day.</p>}
      </div>
    );
  }

  if (plan.kind === 'routine' && routine && !fulfilled) {
    const isToday = day === today;
    const names = routine.exercises.length;
    return (
      <div className={cx('rounded-slab p-5', isToday ? 'bg-accent text-accent-ink' : 'bg-surface')}>
        <p className={cx('font-semibold', !isToday && 'text-muted')}>{plan.source === 'assigned' ? 'Assigned to this day' : 'Next in your plan'}</p>
        <p className={cx('display mt-3', slabTitleSize(routine.name))}>{routine.name}</p>
        <SetStrip groups={routineGroups(routine)} className={cx('mt-5 h-2.5', !isToday && 'text-accent-text')} />
        <p className={cx('mt-3 font-medium', !isToday && 'text-muted')}>
          {names === 0 ? 'No exercises yet' : `${plural(names, 'exercise')}, ${plural(routine.exercises.reduce((n, e) => n + e.sets.length, 0), 'set')}`}
        </p>
        <div className="mt-5 flex gap-2">
          {!isToday ? (
            <Button className="flex-1" onClick={() => void navigate(`/gym/routines/${routine.id}`)}>
              View routine
            </Button>
          ) : names === 0 ? (
            <Button variant="ink" large className="flex-1" onClick={() => void navigate(`/gym/routines/${routine.id}`)}>
              Add exercises
            </Button>
          ) : (
            <Button variant="ink" large className="flex-1" icon={<Play size={20} fill="currentColor" />} onClick={() => onStart(routine.id)}>
              Start workout
            </Button>
          )}
          <button
            type="button"
            onClick={onChange}
            aria-label="Change this day"
            title="Change this day"
            className={cx('grid w-14 shrink-0 place-items-center rounded-control border-2', isToday ? 'border-accent-ink/35' : 'border-line text-muted')}
          >
            <CalendarCog size={22} />
          </button>
        </div>
      </div>
    );
  }

  if (plan.kind === 'rest') {
    return (
      <div className="rounded-slab bg-surface p-5">
        <p className="font-semibold text-muted">{plan.source === 'assigned' ? 'Assigned to this day' : 'In your plan'}</p>
        <p className="display mt-3 flex items-center gap-3 text-[44px]">
          Rest <Moon size={34} className="text-muted" aria-hidden="true" />
        </p>
        <Button block className="mt-5" icon={<CalendarCog size={20} />} onClick={onChange}>
          Change this day
        </Button>
      </div>
    );
  }

  if (done.length > 0) {
    return (
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => void navigate('/gym')}>
          Train another routine
        </Button>
      </div>
    );
  }

  return (
    <EmptyState
      title="Nothing planned"
      action={
        <>
          {hasRoutines && (
            <Button variant="primary" onClick={onChange}>
              Choose a routine
            </Button>
          )}
          {!hasPlan && <Button onClick={() => void navigate('/gym/plan')}>Set up a plan</Button>}
        </>
      }
    >
      Assign a routine or a rest to this day{hasPlan ? '.' : ', or build a plan so the next one is suggested for you.'}
    </EmptyState>
  );
}
