import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button, IconButton } from './Button';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Queda fijo bajo el contenido desplazable. */
  footer?: ReactNode;
  /** Fijo encima del contenido, por ejemplo un buscador. */
  toolbar?: ReactNode;
}

/**
 * Hoja modal sobre `<dialog>`: foco contenido, Escape y capa superior nativos.
 * Se monta para abrir y se desmonta para cerrar.
 */
export function Sheet({ title, onClose, children, footer, toolbar }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog).focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="flex items-center gap-2 pt-3 pr-3 pb-2 pl-5">
        <h2 id={titleId} className="heading min-w-0 flex-1 text-xl [overflow-wrap:anywhere]">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <X size={22} />
        </IconButton>
      </header>
      {toolbar && <div className="px-5 pb-3">{toolbar}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
      {footer ? (
        <footer className="flex flex-col gap-2 border-t border-line px-5 pt-3 pb-[max(1rem,var(--safe-bottom))]">
          {footer}
        </footer>
      ) : (
        <div className="h-[var(--safe-bottom)] shrink-0" />
      )}
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({ title, body, confirmLabel, cancelLabel = 'Cancel', onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button block className="text-danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button block variant="ghost" className="text-text" onClick={onClose}>
            {cancelLabel}
          </Button>
        </>
      }
    >
      <p className="text-muted">{body}</p>
    </Sheet>
  );
}

export interface MenuItem {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** Lista de acciones de un elemento. */
export function MenuSheet({ title, items, onClose }: { title: string; items: MenuItem[]; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <ul className="-mx-2">
        {items.map((item) => (
          <li key={item.label}>
            <button
              type="button"
              disabled={item.disabled}
              className={`flex min-h-13 w-full items-center gap-4 rounded-control px-2 text-left font-medium active:bg-raised disabled:opacity-40 ${item.danger ? 'text-danger' : ''}`}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
            >
              <span className={item.danger ? '' : 'text-muted'}>{item.icon}</span>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
