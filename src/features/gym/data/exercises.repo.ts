import { db } from '@/shared/db/db';
import { newId } from '@/shared/lib/ids';
import { toInstant } from '@/shared/lib/dates';
import type { Exercise, ExerciseKind, Media, Muscle } from '../domain/types';

export interface ExerciseInput {
  name: string;
  kind: ExerciseKind;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
}

/** `undefined` deja la imagen como está; `null` la quita. */
export type MediaInput = Pick<Media, 'mime' | 'bytes' | 'thumb' | 'thumbMime'> | null | undefined;

export class KindLockedError extends Error {
  constructor() {
    super('The type of an exercise with logged sets cannot change');
    this.name = 'KindLockedError';
  }
}

const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' });

export async function listExercises(): Promise<Exercise[]> {
  return (await db.exercises.toArray()).filter((e) => !e.deletedAt).sort(byName);
}

export async function getExercise(id: string): Promise<Exercise | null> {
  const exercise = await db.exercises.get(id);
  return exercise && !exercise.deletedAt ? exercise : null;
}

export async function getMedia(id: string): Promise<Media | null> {
  return (await db.media.get(id)) ?? null;
}

/** Con series registradas, cambiar el tipo falsearía el historial. */
export async function isKindLocked(exerciseId: string): Promise<boolean> {
  const finished = await db.sessions.where('performedExerciseIds').equals(exerciseId).toArray();
  if (finished.some((s) => !s.deletedAt)) return true;
  const active = await db.sessions.where('status').equals('active').toArray();
  return active.some((s) => s.exercises.some((e) => e.exerciseId === exerciseId));
}

async function storeMedia(input: NonNullable<MediaInput>): Promise<string> {
  const id = newId();
  await db.media.add({ id, createdAt: toInstant(new Date()), ...input });
  return id;
}

function normalize(input: ExerciseInput): ExerciseInput {
  return {
    name: input.name.trim(),
    kind: input.kind,
    primaryMuscle: input.primaryMuscle,
    secondaryMuscles: input.secondaryMuscles.filter((m) => m !== input.primaryMuscle),
  };
}

export async function createExercise(input: ExerciseInput, media?: MediaInput): Promise<string> {
  const id = newId();
  const now = toInstant(new Date());
  await db.transaction('rw', db.exercises, db.media, async () => {
    await db.exercises.add({
      id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      ...normalize(input),
      mediaId: media ? await storeMedia(media) : null,
      archivedAt: null,
      isSample: false,
    });
  });
  return id;
}

export async function updateExercise(id: string, input: ExerciseInput, media?: MediaInput): Promise<void> {
  await db.transaction('rw', db.exercises, db.media, db.sessions, async () => {
    const current = await db.exercises.get(id);
    if (!current) return;
    if (current.kind !== input.kind && (await isKindLocked(id))) throw new KindLockedError();
    let mediaId = current.mediaId;
    if (media !== undefined) {
      if (mediaId) await db.media.delete(mediaId);
      mediaId = media ? await storeMedia(media) : null;
    }
    await db.exercises.put({
      ...current,
      ...normalize(input),
      mediaId,
      isSample: false,
      updatedAt: toInstant(new Date()),
    });
  });
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  const now = toInstant(new Date());
  await db.exercises.update(id, { archivedAt: archived ? now : null, updatedAt: now, isSample: false });
}
