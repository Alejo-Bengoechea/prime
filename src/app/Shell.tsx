import { ChartNoAxesColumn, ChevronRight, Dumbbell, House, Settings, Target, Utensils } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { formatElapsed } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/numbers';
import { Bolt } from '@/shared/ui/Bolt';
import { cx } from '@/shared/ui/cx';
import { useKeyboardInset, useNow } from '@/shared/ui/hooks';
import { Toaster } from '@/shared/ui/toast';
import { useActiveSession } from '@/features/gym/data/hooks';
import { elapsedMs, summarize } from '@/features/gym/domain/session';
import type { Session } from '@/features/gym/domain/types';
import { sessionGroups, SetStrip } from '@/features/gym/ui/parts';
import { useAccentSync } from '@/features/settings/ui/accent';
import { UpdatePrompt } from './UpdatePrompt';

const TABS = [
  { to: '/', label: 'Home', icon: House },
  { to: '/gym', label: 'Gym', icon: Dumbbell },
  { to: '/food', label: 'Food', icon: Utensils },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
  { to: '/goals', label: 'Goals', icon: Target },
];

export function Shell() {
  useAccentSync();
  useKeyboardInset();
  const { pathname } = useLocation();
  const session = useActiveSession();
  const showDock = !!session && pathname !== '/gym/session' && pathname !== '/';

  // Con llaves: en Chromium reciente scrollTo devuelve una promesa.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh desk:pl-24">
      <main className={cx(showDock ? 'pb-[calc(var(--nav-h)+var(--safe-bottom)+112px)]' : 'pb-[calc(var(--nav-h)+var(--safe-bottom)+32px)]')}>
        <Outlet />
      </main>

      {/* Con el teclado abierto se aparta todo lo fijo de abajo. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 in-data-keyboard:hidden desk:left-24">
        <div className="flex flex-col gap-2 pb-2">
          <Toaster />
          <UpdatePrompt training={!!session} />
          {showDock && <SessionDock session={session} />}
        </div>
        <div className="h-[calc(var(--nav-h)+var(--safe-bottom))] desk:hidden" />
      </div>

      <nav
        aria-label="Main"
        className={cx(
          'fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg pb-[var(--safe-bottom)] in-data-keyboard:hidden',
          'desk:inset-y-0 desk:right-auto desk:flex desk:w-24 desk:flex-col desk:items-center desk:border-t-0 desk:border-r desk:py-6',
        )}
      >
        <Link to="/" aria-label="Prime" className="mb-6 hidden size-12 place-items-center text-accent-text desk:grid">
          <Bolt className="size-9" />
        </Link>
        <ul className="grid h-[var(--nav-h)] grid-cols-5 desk:flex desk:h-auto desk:flex-1 desk:flex-col desk:gap-2">
          {TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex h-full flex-col items-center justify-center gap-1 text-[12px] font-semibold desk:h-16 desk:w-18 desk:rounded-control',
                    isActive ? 'text-text desk:bg-raised [&_svg]:text-accent-text' : 'text-faint hover:text-text',
                  )
                }
              >
                <Icon size={23} strokeWidth={2.1} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
        <Link to="/settings" aria-label="Settings" className="hidden size-12 place-items-center rounded-control text-faint hover:text-text desk:grid">
          <Settings size={22} />
        </Link>
      </nav>
    </div>
  );
}

/** Vuelve a la sesión abierta con un toque desde cualquier pestaña. */
function SessionDock({ session }: { session: Session }) {
  const now = useNow(1000);
  const { exercisesPending } = summarize(session);
  return (
    <Link to="/gym/session" className="pointer-events-auto mx-2 block rounded-card bg-accent px-4 pt-3 pb-3.5 text-accent-ink shadow-lg desk:mx-auto desk:w-full desk:max-w-md">
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1 truncate font-bold">
          <span className="sr-only">Return to workout: </span>
          {session.routineName}
        </span>
        <span className="text-[15px] font-medium">{exercisesPending === 0 ? 'All done' : `${plural(exercisesPending, 'exercise')} left`}</span>
        <span className="num font-bold">{formatElapsed(elapsedMs(session, now))}</span>
        <ChevronRight size={20} aria-hidden="true" />
      </span>
      <SetStrip groups={sessionGroups(session)} className="mt-2.5 h-1.5" />
    </Link>
  );
}
