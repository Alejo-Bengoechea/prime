import { useState, type Ref } from 'react';
import { cleanDecimalInput, cleanIntegerInput, formatNumber, parseDecimal, parseReps } from '../lib/numbers';
import { cx } from './cx';

interface NumberFieldProps {
  label: string;
  value: number | null;
  /** Se ve atenuado cuando no hay valor propio. */
  suggestion?: number | null;
  integer?: boolean;
  onChange: (value: number | null) => void;
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Entrada numérica que acepta coma o punto y avisa en cada pulsación, para que
 * nada quede sin guardar. Mientras tiene el foco conserva el texto tal cual.
 */
export function NumberField({ label, value, suggestion, integer, onChange, className, ref }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const stored = value === null ? '' : formatNumber(value);

  return (
    <input
      ref={ref}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      placeholder={suggestion == null ? '' : formatNumber(suggestion)}
      value={draft ?? stored}
      onFocus={(e) => {
        setDraft(stored);
        const input = e.currentTarget;
        requestAnimationFrame(() => input.select());
      }}
      onChange={(e) => {
        const text = integer ? cleanIntegerInput(e.target.value) : cleanDecimalInput(e.target.value);
        setDraft(text);
        const parsed = integer ? parseReps(text) : parseDecimal(text);
        if (parsed !== null || text === '') onChange(parsed);
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={cx(
        'num h-12 w-full min-w-0 rounded-control bg-raised text-center text-lg font-semibold text-text',
        'placeholder:font-medium placeholder:text-faint',
        className,
      )}
    />
  );
}
