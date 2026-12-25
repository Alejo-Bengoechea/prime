import { Link } from 'react-router';
import { Page, PageTitle } from '@/shared/ui/layout';

const SECTIONS = {
  food: {
    title: 'Food',
    lead: "Food isn't built yet.",
    items: ['Your own foods and recipes', 'Meals planned by day and week', 'Confirming a meal with one tap', 'A weekly nutrition balance'],
  },
  progress: {
    title: 'Progress',
    lead: "Progress isn't built yet.",
    items: ['Body weight with weekly averages', 'Measurements and comparable photos', 'Records and volume per exercise'],
  },
  goals: {
    title: 'Goals',
    lead: "Goals isn't built yet.",
    items: ['One main goal split into dated seasons', 'Targets you can measure', 'Training and nutrition plans linked to each season'],
  },
} as const;

/** Estado honesto de una sección pendiente: ni acciones ni cifras simuladas. */
export function UpcomingPage({ section }: { section: keyof typeof SECTIONS }) {
  const { title, lead, items } = SECTIONS[section];
  return (
    <Page>
      <PageTitle>{title}</PageTitle>
      <p className="heading mt-6 text-xl">{lead}</p>
      <p className="mt-1 text-muted">When it arrives, this is where you'll find:</p>
      <ul className="mt-3">
        {items.map((item) => (
          <li key={item} className="border-b border-line py-3 last:border-0">
            {item}
          </li>
        ))}
      </ul>
      {section === 'progress' && (
        <p className="mt-6 text-muted">
          Your finished workouts are already saved in{' '}
          <Link to="/gym/history" className="font-semibold text-accent-text underline underline-offset-4">
            Gym history
          </Link>
          .
        </p>
      )}
    </Page>
  );
}
