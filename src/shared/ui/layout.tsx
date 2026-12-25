import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from './cx';

/** Contenedor de página con los márgenes y el espacio seguro superior. */
export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={cx('mx-auto w-full px-4 pt-[calc(var(--safe-top)+12px)] desk:px-8 desk:pt-8', wide ? 'max-w-5xl' : 'max-w-2xl')}>
      {children}
    </div>
  );
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex min-h-12 items-center justify-between gap-3">
      <h1 className="display text-[32px]">{children}</h1>
      {actions && <div className="-mr-2 flex items-center">{actions}</div>}
    </header>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="-ml-2 inline-flex min-h-11 items-center gap-0.5 pr-3 font-medium text-muted hover:text-text">
      <ChevronLeft size={22} />
      {children}
    </Link>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card bg-surface p-5">
      <p className="heading text-lg">{title}</p>
      <p className="mt-1 max-w-[46ch] text-muted">{children}</p>
      {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <h2 className="heading text-[17px]">{children}</h2>
      {action}
    </div>
  );
}
