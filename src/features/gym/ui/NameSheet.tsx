import { useState } from 'react';
import { AutoTextarea } from '@/shared/ui/AutoTextarea';
import { Button } from '@/shared/ui/Button';
import { Sheet } from '@/shared/ui/Sheet';

interface NameSheetProps {
  title: string;
  label: string;
  placeholder: string;
  submitLabel: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

export function NameSheet({ title, label, placeholder, submitLabel, onSubmit, onClose }: NameSheetProps) {
  const [name, setName] = useState('');
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <Button type="submit" form="name-form" variant="primary" large block disabled={!name.trim()}>
          {submitLabel}
        </Button>
      }
    >
      <form
        id="name-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSubmit(name);
        }}
      >
        <label className="flex flex-col gap-2 pt-1">
          <span className="font-semibold">{label}</span>
          <input
            data-autofocus=""
            value={name}
            placeholder={placeholder}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            maxLength={60}
            className="h-13 rounded-control bg-raised px-4 text-[17px] placeholder:text-faint"
          />
        </label>
      </form>
    </Sheet>
  );
}

/** Título que se edita en el sitio. Vacío recupera el nombre anterior. */
export function EditableTitle({ value, label, onSave }: { value: string; label: string; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <h1 className="display text-[32px]">
      <span className="sr-only">{value}</span>
      <AutoTextarea
        aria-label={label}
        maxLength={60}
        value={draft ?? value}
        onFocus={() => setDraft(value)}
        onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (draft !== null && draft.trim() && draft.trim() !== value) onSave(draft);
          setDraft(null);
        }}
        className="rounded-control bg-transparent py-1 text-[32px] outline-none focus:bg-raised focus:px-2"
      />
    </h1>
  );
}
