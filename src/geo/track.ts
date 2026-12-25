import type { LatLng } from './geo.ts';
import { haversine } from './geo.ts';

/**
 * Distance travelled at each point of a track. A gap between two segments
 * counts zero, so it matches the length of the segments together.
 * @param segments - The recorded segments, in order.
 * @returns Metres at each point, over all segments.
 */
export function computeCumulativeDistance(
  segments: ReadonlyArray<readonly LatLng[]>,
): number[] {
  const distances: number[] = [];
  let total = 0;
  for (const segment of segments) {
    let previous: LatLng | undefined;
    for (const point of segment) {
      if (previous) total += haversine(previous, point);
      distances.push(total);
      previous = point;
    }
  }
  return distances;
}
