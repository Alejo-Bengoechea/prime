import { ImagePlus, Lock } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { searchKey } from '@/shared/lib/text';
import { Button } from '@/shared/ui/Button';
import { cx } from '@/shared/ui/cx';
import { Sheet } from '@/shared/ui/Sheet';
import { createExercise, updateExercise, type MediaInput } from '../data/exercises.repo';
import { useExercises, useKindLocked, useMediaUrl } from '../data/hooks';
import { KIND_LABELS, MUSCLE_LABELS } from '../domain/labels';
import { EXERCISE_KINDS, MUSCLES, type Exercise, type ExerciseKind, type Muscle } from '../domain/types';
import { MEDIA_ACCEPT, MediaError, readMedia } from './media';

interface ExerciseFormProps {
  exercise?: Exercise;
  initialName?: string;
  onSaved: (id: string) => void;
  onClose: () => void;
}

export function ExerciseForm({ exercise, initialName = '', onSaved, onClose }: ExerciseFormProps) {
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [kind, setKind] = useState<ExerciseKind>(exercise?.kind ?? 'weight');
  const [primary, setPrimary] = useState<Muscle | null>(exercise?.primaryMuscle ?? null);
  const [secondary, setSecondary] = useState<Muscle[]>(exercise?.secondaryMuscles ?? []);
  const [media, setMedia] = useState<MediaInput>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; muscle?: string; media?: string }>({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const library = useExercises();
  const locked = useKindLocked(exercise?.id ?? null) ?? !!exercise;
  const storedUrl = useMediaUrl(media === undefined ? (exercise?.mediaId ?? null) : null, 'full');
  const imageUrl = preview ?? storedUrl;

  async function pickFile(file: File | undefined) {
    if (!file) return;
    try {
      const next = await readMedia(file);
      if (preview) URL.revokeObjectURL(preview);
      setMedia(next);
      setPreview(URL.createObjectURL(file));
      setErrors((e) => ({ ...e, media: undefined }));
    } catch (error) {
      setErrors((e) => ({ ...e, media: error instanceof MediaError ? error.message : "That file couldn't be loaded." }));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const twin = library?.find((e) => e.id !== exercise?.id && searchKey(e.name) === searchKey(name));
    const found = {
      name: !name.trim()
        ? 'Give the exercise a name.'
        : twin
          ? `You already have ${twin.name}${twin.archivedAt ? ' in archived exercises' : ''}.`
          : undefined,
      muscle: primary ? undefined : 'Pick the main muscle.',
    };
    setErrors((e) => ({ ...e, ...found }));
    if (found.name || found.muscle || !primary) return;

    setSaving(true);
    const input = { name, kind, primaryMuscle: primary, secondaryMuscles: secondary };
    try {
      const id = exercise ? exercise.id : await createExercise(input, media);
      if (exercise) await updateExercise(exercise.id, input, media);
      onSaved(id);
    } catch {
      setSaving(false);
      setErrors((e) => ({ ...e, media: "The exercise couldn't be saved. Your browser may be out of space." }));
    }
  }

  return (
    <Sheet
      title={exercise ? 'Edit exercise' : 'New exercise'}
      onClose={onClose}
      footer={
        <Button type="submit" form="exercise-form" variant="primary" large block disabled={saving}>
          {exercise ? 'Save changes' : 'Create exercise'}
        </Button>
      }
    >
      <form id="exercise-form" onSubmit={submit} noValidate className="flex flex-col gap-6 pt-1">
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Name</span>
          <input
            data-autofocus={exercise ? undefined : ''}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'exercise-name-error' : undefined}
            autoComplete="off"
            maxLength={80}
            className="h-13 rounded-control bg-raised px-4 text-[17px]"
          />
          {errors.name && (
            <span id="exercise-name-error" className="text-[15px] text-danger">
              {errors.name}
            </span>
          )}
        </label>

        <fieldset disabled={locked}>
          <legend className="mb-2 font-semibold">What you log</legend>
          <div className="flex flex-col gap-2">
            {EXERCISE_KINDS.filter((k) => !locked || k === kind).map((k) => (
              <label
                key={k}
                className={cx(
                  'flex min-h-14 items-center gap-3 rounded-control border px-4 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text',
                  kind === k ? 'border-accent-text bg-raised' : 'border-line',
                )}
              >
                <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
                <span className="flex-1">
                  <span className="block font-semibold">{KIND_LABELS[k].label}</span>
                  <span className="block text-[15px] text-muted">{KIND_LABELS[k].hint}</span>
                </span>
                {locked && <Lock size={18} className="text-faint" />}
              </label>
            ))}
          </div>
          {locked && (
            <p className="mt-2 text-[15px] text-muted">
              This exercise already has logged sets, so its type is fixed. Create another exercise to log it differently.
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-semibold">Main muscle</legend>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.map((m) => (
              <Choice
                key={m}
                type="radio"
                name="primary"
                checked={primary === m}
                onChange={() => {
                  setPrimary(m);
                  setSecondary((s) => s.filter((x) => x !== m));
                }}
              >
                {MUSCLE_LABELS[m]}
              </Choice>
            ))}
          </div>
          {errors.muscle && <p className="mt-2 text-[15px] text-danger">{errors.muscle}</p>}
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-semibold">
            Secondary muscles <span className="font-normal text-muted">(optional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.filter((m) => m !== primary).map((m) => (
              <Choice
                key={m}
                type="checkbox"
                checked={secondary.includes(m)}
                onChange={() => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))}
              >
                {MUSCLE_LABELS[m]}
              </Choice>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="mb-2 font-semibold">
            Demo GIF <span className="font-normal text-muted">(optional)</span>
          </p>
          <input
            ref={fileRef}
            type="file"
            accept={MEDIA_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label="Demo GIF file"
            onChange={(e) => {
              void pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {imageUrl ? (
            <div className="flex flex-col gap-2">
              <img src={imageUrl} alt="Demo preview" className="max-h-56 w-full rounded-card bg-raised object-contain" />
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => fileRef.current?.click()}>
                  Replace
                </Button>
                <Button
                  className="flex-1"
                  variant="danger"
                  onClick={() => {
                    setMedia(null);
                    setPreview(null);
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-20 w-full items-center justify-center gap-3 rounded-card border border-dashed border-line font-medium text-muted active:bg-raised"
            >
              <ImagePlus size={20} />
              Choose a GIF or image
            </button>
          )}
          {errors.media && (
            <p role="alert" className="mt-2 text-[15px] text-danger">
              {errors.media}
            </p>
          )}
        </div>
      </form>
    </Sheet>
  );
}

function Choice({ children, ...input }: { children: string } & React.ComponentProps<'input'>) {
  return (
    <label
      className={cx(
        'inline-flex min-h-11 items-center rounded-control border px-3.5 text-[15px] font-medium select-none',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text',
        input.checked ? 'border-accent bg-accent text-accent-ink' : 'border-line text-text',
      )}
    >
      <input {...input} className="sr-only" />
      {children}
    </label>
  );
}
