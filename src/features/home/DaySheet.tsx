import { CalendarSync, Moon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CalendarDay } from '@/shared/lib/dates';
import { Sheet } from '@/shared/ui/Sheet';
import { assignDay, clearAssignment } from '@/features/gym/data/plans.repo';
import { routineSize } from '@/features/gym/ui/parts';
import type { Routine } from '@/features/gym/domain/types';

interface DaySheetProps {
  day: CalendarDay;
  title: string;
  routines: Routine[];
  assigned: boolean;
  hasPlan: boolean;
  onClose: () => void;
}

/** Fija una rutina o un descanso en una fecha. */
export function DaySheet({ day, title, routines, assigned, hasPlan, onClose }: DaySheetProps) {
  const pick = (action: () => Promise<void>) => () => {
    void action();
    onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="-mt-1 mb-2 text-muted">What you choose here takes priority over your plan.</p>
      <ul>
        {assigned && (
          <Option
            icon={<CalendarSync size={18} />}
            label={hasPlan ? 'Follow the plan' : 'Clear this day'}
            onPick={pick(() => clearAssignment(day))}
          />
        )}
        <Option icon={<Moon size={18} />} label="Rest" onPick={pick(() => assignDay(day, null))} />
        {routines.map((r) => (
          <Option key={r.id} label={r.name} detail={routineSize(r)} onPick={pick(() => assignDay(day, r.id))} />
        ))}
      </ul>
    </Sheet>
  );
}

function Option({ icon, label, detail, onPick }: { icon?: ReactNode; label: string; detail?: string; onPick: () => void }) {
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={onPick} className="flex min-h-15 w-full items-center gap-2 text-left active:bg-raised">
        {icon && <span className="text-muted">{icon}</span>}
        <span className="min-w-0">
          <span className="block font-semibold [overflow-wrap:anywhere]">{label}</span>
          {detail && <span className="block text-[15px] text-muted">{detail}</span>}
        </span>
      </button>
    </li>
  );
}
