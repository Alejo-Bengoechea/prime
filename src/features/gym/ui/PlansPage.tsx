import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { plural } from '@/shared/lib/numbers';
import { Button } from '@/shared/ui/Button';
import { EmptyState, SectionTitle } from '@/shared/ui/layout';
import { useActivePlan, usePlans } from '../data/hooks';
import { activatePlan, createPlan } from '../data/plans.repo';
import { NameSheet } from './NameSheet';
import { PlanEditor } from './PlanEditor';

export function PlansPage() {
  const plans = usePlans();
  const active = useActivePlan();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  if (!plans || active === undefined) return null;
  const others = plans.filter((p) => p.id !== active?.id);

  return (
    <>
      {active ? (
        <PlanEditor plan={active} active />
      ) : (
        <EmptyState
          title={plans.length === 0 ? 'No plan yet' : 'No plan in use'}
          action={
            <Button variant="primary" icon={<Plus size={20} />} onClick={() => setCreating(true)}>
              New plan
            </Button>
          }
        >
          A plan is a cycle of routines and rest days of any length. Home suggests the next one, and it starts over when it ends.
        </EmptyState>
      )}

      {others.length > 0 && (
        <section className="mt-8">
          <SectionTitle>{active ? 'Other plans' : 'Your plans'}</SectionTitle>
          <ul>
            {others.map((plan) => (
              <li key={plan.id} className="flex min-h-16 items-center gap-3 border-b border-line last:border-0">
                <Link to={`/gym/plan/${plan.id}`} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center">
                  <span className="font-semibold [overflow-wrap:anywhere]">{plan.name}</span>
                  <span className="text-[15px] text-muted">{plural(plan.days.length, 'day')}</span>
                </Link>
                <Button aria-label={`Use ${plan.name}`} onClick={() => void activatePlan(plan.id)}>
                  Use
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {active && (
        <Button variant="ghost" className="mt-4 -ml-4" icon={<Plus size={18} />} onClick={() => setCreating(true)}>
          New plan
        </Button>
      )}

      {creating && (
        <NameSheet
          title="New plan"
          label="Name"
          placeholder="Two-week split"
          submitLabel="Create plan"
          onClose={() => setCreating(false)}
          onSubmit={async (name) => {
            const id = await createPlan(name);
            setCreating(false);
            if (active) await navigate(`/gym/plan/${id}`);
          }}
        />
      )}
    </>
  );
}
