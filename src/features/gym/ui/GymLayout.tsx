import { NavLink, Outlet } from 'react-router';
import { Page, PageTitle } from '@/shared/ui/layout';
import { cx } from '@/shared/ui/cx';

const TABS = [
  { to: '/gym', label: 'Routines' },
  { to: '/gym/plan', label: 'Plan' },
  { to: '/gym/exercises', label: 'Exercises' },
  { to: '/gym/history', label: 'History' },
];

export function GymLayout() {
  return (
    <Page>
      <PageTitle>Gym</PageTitle>
      <nav aria-label="Gym sections" className="no-scrollbar -mx-4 mt-1 mb-4 flex gap-5 overflow-x-auto border-b border-line px-4">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end
            className={({ isActive }) =>
              cx(
                '-mb-px flex min-h-12 items-center border-b-2 font-semibold',
                isActive ? 'border-accent-text text-text' : 'border-transparent text-muted',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </Page>
  );
}
