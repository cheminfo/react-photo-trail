import type { LatLng } from '../../geo/geo.ts';
import { bearing } from '../../geo/geo.ts';
import { computeCumulativeDistance } from '../../geo/track.ts';

/** The recorded track as a line the camera can travel along. */
export interface FlightPath {
  /** Every recorded point, across segments, in order. */
  points: readonly LatLng[];
  /**
   * Metres travelled at each point. A gap between two segments counts zero,
   * so the flight jumps it instead of crossing ground nobody walked.
   */
  distances: readonly number[];
  /** Total metres of the flight. */
  length: number;
}

/** Where the camera looks ahead to, so it turns with the trail, not with every GPS wobble. */
const LOOK_AHEAD_M = 250;
/** And how far back it starts that line, so a hairpin is rounded, not snapped. */
const LOOK_BEHIND_M = 60;

/** Seconds of flight per kilometre at ×1, before the bounds below. */
const SECONDS_PER_KM = 3;
const MIN_FLIGHT_S = 15;
const MAX_FLIGHT_S = 90;

/**
 * Builds the flight path of a track.
 * @param points - The flat view of every segment, in order.
 * @param segments - The same points, per segment.
 * @returns The path.
 */
export function buildFlightPath(
  points: readonly LatLng[],
  segments: LatLng[][],
): FlightPath {
  const distances = computeCumulativeDistance(segments);
  return { points, distances, length: distances.at(-1) ?? 0 };
}

/**
 * The point at a distance along the path, interpolated between the two
 * recorded points around it.
 * @param path - The flight path.
 * @param distance - Metres from the start; clamped to the path.
 * @returns The position, and the index of the recorded point at or before it.
 */
export function positionAt(
  path: FlightPath,
  distance: number,
): LatLng & { index: number } {
  const { points, distances } = path;
  const index = indexAt(distances, distance);
  const from = points[index] ?? { lat: 0, lng: 0 };
  const to = points[index + 1];
  if (to === undefined) return { lat: from.lat, lng: from.lng, index };
  const start = distances[index] ?? 0;
  const span = (distances[index + 1] ?? start) - start;
  const t = span > 0 ? Math.min(1, Math.max(0, (distance - start) / span)) : 0;
  return {
    lat: from.lat + t * (to.lat - from.lat),
    lng: from.lng + t * (to.lng - from.lng),
    index,
  };
}

/**
 * The direction of travel at a distance, read over a stretch of the trail
 * rather than between two neighbouring points.
 * @param path - The flight path.
 * @param distance - Metres from the start.
 * @returns Degrees clockwise from north, or null where the stretch has no
 * length (a single point).
 */
export function headingAt(path: FlightPath, distance: number): number | null {
  const from = positionAt(path, Math.max(0, distance - LOOK_BEHIND_M));
  const to = positionAt(path, Math.min(path.length, distance + LOOK_AHEAD_M));
  if (from.lat === to.lat && from.lng === to.lng) return null;
  return bearing(from, to);
}

/**
 * Turns a bearing towards a target as a first-order lag, the short way round.
 * @param current - The bearing now, in degrees.
 * @param target - The bearing to turn towards, in degrees.
 * @param elapsedMs - Time since the last step.
 * @param timeConstantMs - Time to cover about two thirds of the turn.
 * @returns The new bearing, in `[0, 360)`.
 */
export function easeBearing(
  current: number,
  target: number,
  elapsedMs: number,
  timeConstantMs = 1200,
): number {
  const turn = ((((target - current) % 360) + 540) % 360) - 180;
  const factor = 1 - Math.exp(-elapsedMs / timeConstantMs);
  return (((current + turn * factor) % 360) + 360) % 360;
}

/**
 * Ground speed at ×1: a short walk still takes long enough to watch, and a
 * long tour does not take all afternoon.
 * @param length - Metres of the flight.
 * @returns Metres per second.
 */
export function flightSpeed(length: number): number {
  const seconds = Math.min(
    MAX_FLIGHT_S,
    Math.max(MIN_FLIGHT_S, (length / 1000) * SECONDS_PER_KM),
  );
  return length / seconds;
}

/**
 * The last recorded point at or before a distance.
 * @param distances - Cumulative metres, non-decreasing.
 * @param distance - Metres from the start.
 * @returns Its index, between 0 and the last index.
 */
export function indexAt(
  distances: readonly number[],
  distance: number,
): number {
  let low = 0;
  let high = distances.length - 1;
  if (high <= 0 || distance <= (distances[0] ?? 0)) return 0;
  if (distance >= (distances[high] ?? 0)) return high;
  while (high - low > 1) {
    const middle = (low + high) >>> 1;
    if ((distances[middle] ?? 0) <= distance) low = middle;
    else high = middle;
  }
  return low;
}
