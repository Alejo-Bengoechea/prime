import type { ComponentProps } from 'react';
import { cx } from './cx';

interface AutoTextareaProps extends Omit<ComponentProps<'textarea'>, 'value'> {
  value: string;
}

/**
 * Área de texto que crece con el contenido. Una copia invisible del texto da
 * el alto, sin depender de `field-sizing`, que falta en muchos iPhone.
 */
export function AutoTextarea({ value, className, ...props }: AutoTextareaProps) {
  const shared = 'col-start-1 row-start-1 w-full min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap';
  return (
    <span className="grid w-full">
      <span aria-hidden="true" className={cx(shared, className, 'invisible')}>
        {value}{' '}
      </span>
      <textarea {...props} value={value} rows={1} className={cx(shared, className, 'resize-none overflow-hidden')} />
    </span>
  );
}
