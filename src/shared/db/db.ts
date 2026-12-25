import Dexie, { type EntityTable, type Table } from 'dexie';
import type { Assignment, Exercise, Media, Plan, Routine, Session } from '@/features/gym/domain/types';
import type { Settings } from '@/features/settings/domain/settings';

/**
 * Base de datos local.
 *
 * MIGRACIONES: una versión publicada no se edita. Para cambiar el esquema se
 * añade `this.version(n + 1).stores({...}).upgrade(...)` debajo de la última,
 * con una prueba que parta de datos de la versión anterior.
 *
 * Solo se declaran aquí los campos indexados, no todos los que se guardan.
 */
export class PrimeDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  media!: EntityTable<Media, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  plans!: EntityTable<Plan, 'id'>;
  assignments!: Table<Assignment, string>;
  sessions!: EntityTable<Session, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'prime') {
    super(name);
    this.version(1).stores({
      exercises: 'id',
      media: 'id',
      routines: 'id, position',
      plans: 'id',
      assignments: 'date',
      sessions: 'id, status, finishedAt, localDay, *performedExerciseIds',
      settings: 'id',
    });
  }
}

export const db = new PrimeDB();
