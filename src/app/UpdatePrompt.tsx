import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { showToast } from '@/shared/ui/toast';

/**
 * Registra el service worker. Una versión nueva nunca se aplica sola, y
 * durante un entrenamiento ni siquiera se ofrece.
 */
export function UpdatePrompt({ training }: { training: boolean }) {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (offlineReady) showToast('Ready to use offline');
  }, [offlineReady]);

  if (!needRefresh || training) return null;
  return (
    <div className="pointer-events-auto mx-auto flex w-[calc(100%-1rem)] max-w-md items-center gap-3 rounded-card bg-raised py-2 pr-2 pl-4 shadow-lg">
      <p className="flex-1 font-medium">A new version is ready.</p>
      <button type="button" onClick={() => void updateServiceWorker(true)} className="min-h-11 rounded-control bg-text px-4 font-semibold text-bg">
        Update
      </button>
    </div>
  );
}
