import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/shared/ui/Button';
import { Sheet } from '@/shared/ui/Sheet';
import { showToast } from '@/shared/ui/toast';
import { SessionInProgressError, startSession } from '../data/sessions.repo';
import { useActiveSession } from '../data/hooks';

/** Inicia una rutina, o lleva a la sesión abierta si ya hay una. */
export function useStartSession() {
  const navigate = useNavigate();
  const active = useActiveSession();
  const busy = useRef(false);
  const [blocked, setBlocked] = useState(false);

  async function start(routineId: string) {
    if (busy.current) return;
    busy.current = true;
    // Pide al navegador que no borre los datos al liberar espacio.
    void navigator.storage?.persist?.().catch(() => {});
    try {
      await startSession(routineId);
      await navigate('/gym/session');
    } catch (error) {
      if (error instanceof SessionInProgressError) setBlocked(true);
      else showToast("The workout couldn't start. Try again.");
    } finally {
      busy.current = false;
    }
  }

  const dialog = blocked && active && (
    <Sheet
      title={`${active.routineName} is still open`}
      onClose={() => setBlocked(false)}
      footer={
        <Button variant="primary" large block onClick={() => void navigate('/gym/session')}>
          Go to {active.routineName}
        </Button>
      }
    >
      <p className="text-muted">You can only have one workout at a time. Finish or discard it before starting another.</p>
    </Sheet>
  );

  return { start, dialog };
}
