import type { MediaInput } from '../data/exercises.repo';

const TYPES = ['image/gif', 'image/webp', 'image/png', 'image/jpeg'];
export const MEDIA_ACCEPT = TYPES.join(',');
const MAX_BYTES = 15 * 1024 * 1024;
const THUMB = 176;

export class MediaError extends Error {}

/** Lee el archivo y prepara una miniatura fija con el primer fotograma. */
export async function readMedia(file: File): Promise<NonNullable<MediaInput>> {
  if (!TYPES.includes(file.type)) throw new MediaError('Use a GIF, WebP, PNG or JPEG file.');
  if (file.size > MAX_BYTES) throw new MediaError('That file is over 15 MB. Pick a smaller one.');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new MediaError("That file couldn't be read as an image.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(THUMB, side);
  canvas
    .getContext('2d')!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const thumb = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));

  return {
    mime: file.type,
    bytes: await file.arrayBuffer(),
    thumb: thumb ? await thumb.arrayBuffer() : null,
    thumbMime: thumb?.type ?? null,
  };
}
