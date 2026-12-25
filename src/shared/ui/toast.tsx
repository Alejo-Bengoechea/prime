import { useSyncExternalStore } from 'react';

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

function set(toast: Toast | null) {
  current = toast;
  listeners.forEach((l) => l());
}

export function showToast(text: string, action?: Toast['action']) {
  clearTimeout(timer);
  set({ id: nextId++, text, action });
  timer = setTimeout(() => set(null), action ? 6000 : 3200);
}

export function Toaster() {
  const toast = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  return (
    <div role="status" aria-live="polite" className="pointer-events-none flex justify-center px-4 empty:hidden">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-control bg-text px-4 py-2 text-[15px] font-medium text-bg shadow-lg"
        >
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="-my-2 -mr-2 min-h-11 px-2 font-bold underline underline-offset-4"
              onClick={() => {
                toast.action?.run();
                set(null);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
