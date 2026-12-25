import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink active:brightness-90',
  secondary: 'bg-raised text-text active:bg-line',
  ghost: 'text-accent-text active:bg-raised',
  danger: 'text-danger active:bg-raised',
  // Sobre una superficie del color de acento.
  ink: 'bg-accent-ink text-accent active:opacity-85',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  icon?: ReactNode;
  block?: boolean;
  large?: boolean;
}

export function Button({ variant = 'secondary', icon, block, large, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-control px-4 font-semibold transition-[filter,background-color,opacity] duration-100',
        'disabled:opacity-45',
        large ? 'min-h-14 text-[17px]' : 'min-h-12 text-base',
        block && 'w-full',
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ComponentProps<'button'> {
  label: string;
}

export function IconButton({ label, className, children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cx(
        'inline-grid size-11 shrink-0 place-items-center rounded-control text-muted transition-colors duration-100',
        'hover:text-text active:bg-raised disabled:opacity-35',
        className,
      )}
    >
      {children}
    </button>
  );
}
