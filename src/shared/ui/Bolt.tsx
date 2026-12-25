/** Logo de Prime: un rayo con simetría de punto, sin alas. */
export const BOLT_PATH = 'M14.6 1 3.8 13.6h6.7L9.4 23l10.8-12.6h-6.7L14.6 1Z';

export function Bolt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={BOLT_PATH} fill="currentColor" />
    </svg>
  );
}
