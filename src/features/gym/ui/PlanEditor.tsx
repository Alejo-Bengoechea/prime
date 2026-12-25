import { Check, Ellipsis, Moon, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { plural } from '@/shared/lib/numbers';
import { Button, IconButton } from '@/shared/ui/Button';
import { BackLink, EmptyState, Page } from '@/shared/ui/layout';
import { ReorderList } from '@/shared/ui/ReorderList';
import { ConfirmSheet, MenuSheet, Sheet } from '@/shared/ui/Sheet';
import { useActivePlan, usePlan, useRoutines, useSchedule, useToday } from '../data/hooks';
import * as repo from '../data/plans.repo';
import { nextRoutineDay } from '../domain/schedule';
import type { Plan } from '../domain/types';
import { NameSheet } from './NameSheet';
import { Tag } from './parts';

export function PlanPage() {
  const { id = '' } = useParams();
  const plan = usePlan(id);
  const active = useActivePlan();
  if (plan === undefined || active === undefined) return null;
  return (
    <Page>
      <BackLink to="/gym/plan">Plan</BackLink>
      {plan ? (
        <PlanEditor plan={plan} active={active?.id === plan.id} />
      ) : (
        <EmptyState title="Plan not found">It may have been deleted.</EmptyState>
      )}
    </Page>
  );
}

export function PlanEditor({ plan, active }: { plan: Plan; active: boolean }) {
  const routines = useRoutines();
  const today = useToday();
  const schedule = useSchedule(today);
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<'add' | 'menu' | 'rename' | 'delete' | null>(null);
  const close = () => setSheet(null);

  if (!routines || !schedule) return null;
  const byId = new Map(routines.map((r) => [r.id, r]));
  const nextId = active ? nextRoutineDay(schedule) : null;

  const items = plan.days.map((day) => {
    const routine = day.kind === 'routine' ? byId.get(day.routineId) : undefined;
    return {
      id: day.id,
      label: day.kind === 'rest' ? 'Rest' : (routine?.name ?? 'Deleted routine'),
      rest: day.kind === 'rest',
      skipped: day.kind === 'routine' && (!routine || !!routine.archivedAt),
    };
  });

  return (
    <section>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="heading flex flex-wrap items-center gap-2 text-2xl [overflow-wrap:anywhere]">
            {plan.name} {active && <Tag>In use</Tag>}
          </h2>
          <p className="mt-0.5 text-[15px] text-muted">
            {plan.days.length === 0 ? 'Empty cycle' : `${plural(plan.days.length, 'day')}, then it starts over`}
          </p>
        </div>
        <IconButton label="Plan options" className="-mr-2" onClick={() => setSheet('menu')}>
          <Ellipsis size={24} />
        </IconButton>
      </header>

      {!active && (
        <Button variant="primary" block className="mt-4" icon={<Check size={20} />} onClick={() => void repo.activatePlan(plan.id)}>
          Use this plan
        </Button>
      )}

      <div className="mt-3">
        <ReorderList
          items={items}
          onMove={(from, to) => void repo.movePlanDay(plan.id, from, to)}
          render={(item, i) => (
            <div className="flex items-center gap-3">
              <span className="num w-6 text-[15px] text-faint">{i + 1}</span>
              <span className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 ${item.rest || item.skipped ? 'text-muted' : 'font-semibold'}`}>
                {item.rest && <Moon size={16} aria-hidden="true" />}
                <span className="[overflow-wrap:anywhere]">{item.label}</span>
                {item.id === nextId && <Tag>Next</Tag>}
                {item.skipped && <span className="text-[15px]">archived, skipped</span>}
              </span>
              <IconButton label={`Remove day ${i + 1}, ${item.label}`} onClick={() => void repo.removePlanDay(plan.id, item.id)}>
                <X size={18} />
              </IconButton>
            </div>
          )}
        />
      </div>

      {plan.days.length === 0 && (
        <p className="text-muted">Add the days in the order you train. Two weeks is just fourteen days.</p>
      )}
      <Button block className="mt-4" icon={<Plus size={20} />} onClick={() => setSheet('add')}>
        Add days
      </Button>
      <p className="mt-3 text-[15px] text-muted">
        A rest takes one calendar day. A routine waits until you complete it, even if you skip days.
      </p>

      {sheet === 'add' && (
        <Sheet
          title="Add days"
          onClose={close}
          footer={
            <Button variant="primary" large block onClick={close}>
              Done, {plural(plan.days.length, 'day')}
            </Button>
          }
        >
          <ul className="-mt-1">
            <DayOption label="Rest" icon={<Moon size={18} />} count={plan.days.filter((d) => d.kind === 'rest').length} onAdd={() => void repo.addPlanDay(plan.id, null)} />
            {routines
              .filter((r) => !r.archivedAt)
              .map((r) => (
                <DayOption
                  key={r.id}
                  label={r.name}
                  count={plan.days.filter((d) => d.kind === 'routine' && d.routineId === r.id).length}
                  onAdd={() => void repo.addPlanDay(plan.id, r.id)}
                />
              ))}
          </ul>
          {routines.every((r) => r.archivedAt) && <p className="py-4 text-muted">Create a routine first, then add it here.</p>}
        </Sheet>
      )}
      {sheet === 'menu' && (
        <MenuSheet
          title={plan.name}
          onClose={close}
          items={[
            { label: 'Rename', icon: <Pencil size={20} />, onSelect: () => setSheet('rename') },
            ...(active ? [{ label: 'Stop using this plan', icon: <X size={20} />, onSelect: () => void repo.activatePlan(null) }] : []),
            { label: 'Delete plan', icon: <Trash2 size={20} />, danger: true, onSelect: () => setSheet('delete') },
          ]}
        />
      )}
      {sheet === 'rename' && (
        <NameSheet
          title="Rename plan"
          label="Name"
          placeholder={plan.name}
          submitLabel="Save name"
          onClose={close}
          onSubmit={(name) => {
            void repo.renamePlan(plan.id, name);
            close();
          }}
        />
      )}
      {sheet === 'delete' && (
        <ConfirmSheet
          title={`Delete ${plan.name}?`}
          body="Your routines and workout history stay as they are. Only the cycle is deleted."
          confirmLabel="Delete plan"
          onClose={close}
          onConfirm={async () => {
            close();
            await repo.deletePlan(plan.id);
            await navigate('/gym/plan');
          }}
        />
      )}
    </section>
  );
}

function DayOption({ label, icon, count, onAdd }: { label: string; icon?: React.ReactNode; count: number; onAdd: () => void }) {
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={onAdd} aria-label={`Add ${label}`} className="flex min-h-15 w-full items-center gap-3 text-left active:bg-raised">
        <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold [overflow-wrap:anywhere]">
          {icon}
          {label}
        </span>
        {count > 0 && <span className="num text-[15px] text-muted">{count} in plan</span>}
        <Plus size={22} className="text-accent-text" />
      </button>
    </li>
  );
}
