import type { LatLng } from '../../../geo/geo.ts';
import { metersToLatDegrees, metersToLngDegrees } from '../../../geo/geo.ts';
import type { CameraPlan } from '../cameraPlan.ts';
import { shotAt } from '../cameraShot.ts';
import type { FlightPath } from '../flightPath.ts';
import { buildFlightPath, positionAt } from '../flightPath.ts';
import type { ViewFrame } from '../planGeometry.ts';
import { middleBox, screenPosition } from '../planGeometry.ts';

const ORIGIN = { lat: 46.5, lng: 7.9 };

/**
 * A track drawn in metres east and north of a point in the Alps.
 * @param metres - East and north, one pair a point.
 * @returns Its points, and the path to fly along.
 */
export function trackOf(metres: ReadonlyArray<readonly [number, number]>): {
  points: LatLng[];
  path: FlightPath;
} {
  const points = metres.map(([east, north]) => ({
    lat: ORIGIN.lat + metersToLatDegrees(north),
    lng: ORIGIN.lng + metersToLngDegrees(east, ORIGIN.lat),
  }));
  return { points, path: buildFlightPath(points, [points]) };
}

/** A landscape screen, the flight's panel covering its bottom 15%. */
export const LANDSCAPE: ViewFrame = {
  aspect: 16 / 9,
  fov: 36.87,
  centerX: 0.5,
  centerY: 0.5,
  box: middleBox(0, 0.85, 0.4),
};

/** A phone held upright. */
export const PORTRAIT: ViewFrame = { ...LANDSCAPE, aspect: 9 / 19.5 };

/**
 * The flight's panel and profile covering the bottom third: the box the
 * walker is kept in lies above the point the map is centred on.
 */
export const TALL_PANEL: ViewFrame = {
  ...LANDSCAPE,
  box: middleBox(0, 0.68, 0.4),
};

/**
 * Where the walker shows on screen when it has flown a distance, under the
 * plan's camera, over flat ground.
 * @param plan - The course.
 * @param path - The track.
 * @param frame - The view.
 * @param distance - Metres along the track.
 * @returns The place on screen.
 */
export function walkerOnScreen(
  plan: CameraPlan,
  path: FlightPath,
  frame: ViewFrame,
  distance: number,
): { x: number; y: number } {
  const shot = shotAt(plan, distance);
  const walker = positionAt(path, distance);
  const east = (walker.lng - shot.lng) / metersToLngDegrees(1, ORIGIN.lat);
  const north = (walker.lat - shot.lat) / metersToLatDegrees(1);
  const radians = (shot.bearing * Math.PI) / 180;
  const forward = east * Math.sin(radians) + north * Math.cos(radians);
  const right = east * Math.cos(radians) - north * Math.sin(radians);
  return screenPosition(
    frame,
    { range: shot.range, pitch: shot.pitch },
    right,
    forward,
    -shot.elevation,
  );
}
