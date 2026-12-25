import { createBrowserRouter, Navigate } from 'react-router';
import { ExercisePage } from '@/features/gym/ui/ExercisePage';
import { ExercisesPage } from '@/features/gym/ui/ExercisesPage';
import { GymLayout } from '@/features/gym/ui/GymLayout';
import { HistoryPage } from '@/features/gym/ui/HistoryPage';
import { PlanPage } from '@/features/gym/ui/PlanEditor';
import { PlansPage } from '@/features/gym/ui/PlansPage';
import { RoutinePage } from '@/features/gym/ui/RoutinePage';
import { RoutinesPage } from '@/features/gym/ui/RoutinesPage';
import { SessionDetailPage } from '@/features/gym/ui/SessionDetailPage';
import { SessionPage } from '@/features/gym/ui/SessionPage';
import { HomePage } from '@/features/home/HomePage';
import { SettingsPage } from '@/features/settings/ui/SettingsPage';
import { UpcomingPage } from '@/features/upcoming/UpcomingPage';
import { ErrorPage } from './ErrorPage';
import { Shell } from './Shell';

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        path: '/gym',
        element: <GymLayout />,
        children: [
          { index: true, element: <RoutinesPage /> },
          { path: 'plan', element: <PlansPage /> },
          { path: 'exercises', element: <ExercisesPage /> },
          { path: 'history', element: <HistoryPage /> },
        ],
      },
      { path: '/gym/routines/:id', element: <RoutinePage /> },
      { path: '/gym/plan/:id', element: <PlanPage /> },
      { path: '/gym/exercises/:id', element: <ExercisePage /> },
      { path: '/gym/history/:id', element: <SessionDetailPage /> },
      { path: '/gym/session', element: <SessionPage /> },
      { path: '/food', element: <UpcomingPage section="food" /> },
      { path: '/progress', element: <UpcomingPage section="progress" /> },
      { path: '/goals', element: <UpcomingPage section="goals" /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
