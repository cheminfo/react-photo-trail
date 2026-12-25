import { indexAt } from './flightPath.ts';

/** The least height the profile spans, so a flat walk is not drawn as cliffs. */
const MIN_SPAN_M = 100;

/** The elevation along the flight, at every recorded point that has one. */
export interface ElevationProfile {
  /** Metres flown at each point, as on the flight path. */
  distances: number[];
  /** Metres above sea level at each point. */
  elevations: number[];
  /** Metres of the whole flight. */
  length: number;
  min: number;
  max: number;
  /** The bottom of the drawn range: `min`, lowered when the walk is flat. */
  low: number;
  /** The top of the drawn range. */
  high: number;
}

/**
 * The elevation profile of a flight.
 * @param points - The recorded points, in flight order.
 * @param distances - Metres flown at each of them.
 * @returns The profile, or null when fewer than two points have an elevation.
 */
export function buildProfile(
  points: ReadonlyArray<{ ele?: number }>,
  distances: readonly number[],
): ElevationProfile | null {
  const profileDistances: number[] = [];
  const elevations: number[] = [];
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < points.length; index++) {
    const elevation = points[index]?.ele;
    if (elevation === undefined || !Number.isFinite(elevation)) continue;
    profileDistances.push(distances[index] ?? 0);
    elevations.push(elevation);
    if (elevation < min) min = elevation;
    if (elevation > max) max = elevation;
  }
  if (elevations.length < 2) return null;
  const middle = (min + max) / 2;
  const half = Math.max(max - min, MIN_SPAN_M) / 2;
  return {
    distances: profileDistances,
    elevations,
    length: distances.at(-1) ?? 0,
    min,
    max,
    low: Math.min(min, middle - half),
    high: Math.max(max, middle + half),
  };
}

/**
 * The elevation at a distance, interpolated between the two points around it.
 * @param profile - The profile.
 * @param distance - Metres flown.
 * @returns Metres above sea level.
 */
export function elevationAt(
  profile: ElevationProfile,
  distance: number,
): number {
  const { distances, elevations } = profile;
  const index = indexAt(distances, distance);
  const from = elevations[index] ?? 0;
  const to = elevations[index + 1];
  if (to === undefined) return from;
  const start = distances[index] ?? 0;
  const span = (distances[index + 1] ?? start) - start;
  if (span <= 0) return from;
  const t = Math.min(1, Math.max(0, (distance - start) / span));
  return from + t * (to - from);
}
