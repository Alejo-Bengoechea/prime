import { formatNumber } from '@/shared/lib/numbers';
import type { ExerciseKind, Muscle, SetValues } from './types';

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  lats: 'Lats',
  'upper-back': 'Upper back',
  traps: 'Traps',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  'lower-back': 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  abductors: 'Abductors',
  calves: 'Calves',
};

export const KIND_LABELS: Record<ExerciseKind, { label: string; hint: string }> = {
  weight: { label: 'Weight and reps', hint: 'Barbells, dumbbells, machines' },
  bodyweight: { label: 'Reps only', hint: 'Bodyweight, no kilos logged' },
  added: { label: 'Reps and added weight', hint: 'Log only the kilos you add' },
};

/** `60 × 10`, `+12.5 × 8` o `15` según el tipo. */
export function formatSet(kind: ExerciseKind, { weight, reps }: SetValues): string {
  const r = reps === null ? '–' : String(reps);
  if (kind === 'bodyweight') return r;
  const w = weight === null ? '–' : formatNumber(weight);
  return kind === 'added' ? `+${w} × ${r}` : `${w} × ${r}`;
}

export function formatSetLong(kind: ExerciseKind, { weight, reps }: SetValues): string {
  const r = `${reps ?? '–'} ${reps === 1 ? 'rep' : 'reps'}`;
  if (kind === 'bodyweight') return r;
  const w = weight === null ? '–' : formatNumber(weight);
  return `${kind === 'added' ? '+' : ''}${w} kg × ${r}`;
}

export const weightHeading = (kind: ExerciseKind) => (kind === 'added' ? '+ kg' : 'kg');
