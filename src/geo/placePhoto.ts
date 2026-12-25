import { xFindClosestIndex } from 'ml-spectra-processing';

import type { LatLng } from './geo.ts';
import { haversine } from './geo.ts';

/** Every recorded point of a track. */
export interface TimedLine {
  points: readonly LatLng[];
  /** When each point was recorded, in milliseconds; NaN when unknown. */
  times: Float64Array;
}

/** What a photo says of where and when it was taken. */
export interface PhotoMark {
  /** In milliseconds; null, or NaN, when unknown. */
  takenAt: number | null;
  position: LatLng | null;
}

export interface PlacePhotoOptions {
  /**
   * How long before the start and after the end a photo still belongs to the
   * track, in milliseconds.
   * @default Infinity
   */
  marginMs?: number;
  /**
   * How far the point recorded at the time of the photo may be from its
   * position. Beyond it the clock of the camera is not trusted, and the position
   * decides.
   * @default 300
   */
  clockMaxMeters?: number;
  /**
   * How far from the track a photo placed by its position may be.
   * @default Infinity
   */
  maxMeters?: number;
}

/**
 * Finds the point of a track a photo was taken at. Its time puts it on the right
 * leg of a road taken twice; its position decides when its clock is wrong, or
 * when there is no time.
 * @param line - The track.
 * @param photo - The photo.
 * @param options - How far a photo may be from the track.
 * @returns The index of the point, or null when it was not taken there.
 */
export function findPhotoPoint(
  line: TimedLine,
  photo: PhotoMark,
  options: PlacePhotoOptions = {},
): number | null {
  const { marginMs = Infinity, clockMaxMeters = 300, maxMeters } = options;
  const { takenAt, position } = photo;
  const span = getSpan(line.times);
  if (takenAt !== null && !Number.isNaN(takenAt) && span) {
    const isDuring =
      takenAt >= span.first - marginMs && takenAt <= span.last + marginMs;
    if (!isDuring) return null;
    const index = xFindClosestIndex(line.times, takenAt, { sorted: false });
    const point = line.points[index];
    if (!position || !point) return index;
    if (haversine(point, position) <= clockMaxMeters) return index;
  }
  return position && findNearestPoint(line.points, position, maxMeters);
}

/**
 * Finds the point of a track nearest to a place.
 * @param points - The track.
 * @param place - The place.
 * @param maxMeters - How far it may be.
 * @returns The index of the first nearest point, or null when all are too far.
 */
export function findNearestPoint(
  points: readonly LatLng[],
  place: LatLng,
  maxMeters = Infinity,
): number | null {
  let nearest: number | null = null;
  let nearestDistance = Infinity;
  for (const [index, point] of points.entries()) {
    const distance = haversine(point, place);
    if (distance > maxMeters || distance >= nearestDistance) continue;
    nearest = index;
    nearestDistance = distance;
  }
  return nearest;
}

function getSpan(times: Float64Array): { first: number; last: number } | null {
  let first = Infinity;
  let last = -Infinity;
  for (const time of times) {
    if (time < first) first = time;
    if (time > last) last = time;
  }
  return first <= last ? { first, last } : null;
}
