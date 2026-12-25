import * as exifr from 'exifr';

import { toLocalInstant } from './localInstant.ts';
import type { Position } from './position.ts';
import { roundPosition } from './position.ts';

export interface PhotoOrigin {
  /** Null when the photo does not say where it was taken. */
  position: Position | null;
  /** Local instant with its offset; null when the photo does not say when. */
  at: string | null;
}

const EXIF_DATE =
  /^(?<year>\d{4}):(?<month>\d\d):(?<day>\d\d) (?<time>\d\d:\d\d:\d\d)$/;

/**
 * Reads where and when a photo was taken from the metadata of its file.
 * @param file - The photo as the camera wrote it.
 * @returns What it says. A file without metadata says nothing.
 */
export async function readPhotoOrigin(
  file: Blob | Uint8Array,
): Promise<PhotoOrigin> {
  // Node reads a build of this library that only has a default export.
  let tags: Record<string, unknown> | undefined;
  try {
    tags = await exifr.default.parse(file, {
      pick: [
        'DateTimeOriginal',
        'OffsetTimeOriginal',
        'GPSLatitude',
        'GPSLatitudeRef',
        'GPSLongitude',
        'GPSLongitudeRef',
      ],
      reviveValues: false,
    });
  } catch {
    // Metadata that cannot be read is the same as none.
  }
  return {
    position: getPosition(tags?.latitude, tags?.longitude),
    at: getInstant(tags?.DateTimeOriginal, tags?.OffsetTimeOriginal),
  };
}

function getPosition(lat: unknown, lon: unknown): Position | null {
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
  // Zero, zero is what a phone writes when it hides the position.
  return lat === 0 && lon === 0 ? null : roundPosition(lat, lon);
}

function getInstant(date: unknown, offset: unknown): string | null {
  const parts = EXIF_DATE.exec(String(date))?.groups;
  if (!parts) return null;
  const local = `${parts.year}-${parts.month}-${parts.day}T${parts.time}`;
  const instant = new Date(local);
  if (Number.isNaN(instant.getTime())) return null;
  const hasOffset = /^[+-]\d\d:\d\d$/.test(String(offset));
  return hasOffset ? `${local}${String(offset)}` : toLocalInstant(instant);
}
