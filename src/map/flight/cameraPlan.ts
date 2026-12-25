import type { LatLng } from '../../geo/geo.ts';
import { metersToLatDegrees, metersToLngDegrees } from '../../geo/geo.ts';

import type { Course } from './chaseCamera.ts';
import { CHASE_BACK_M, CHASE_HEIGHT_M, planHeights } from './chaseCamera.ts';
import type { ElevationProfile } from './elevationProfile.ts';
import { elevationAt } from './elevationProfile.ts';
import type { FlightPath } from './flightPath.ts';
import { positionAt } from './flightPath.ts';
import type { GroundSampler } from './loadGround.ts';
import type { ViewFrame } from './planGeometry.ts';
import { smoothSeries, unwrapDegrees } from './planSeries.ts';
import { fitTarget } from './targetFit.ts';

/**
 * The camera's course over a whole flight, worked out before it starts, as
 * a film's camera move is: sampled at equal steps of the walker's distance,
 * as smooth as it can be while the walker stays in its box on screen.
 */
export interface CameraPlan {
  /** Metres flown between two samples. */
  step: number;
  /** The point looked at. */
  lat: Float64Array;
  lng: Float64Array;
  /** Its height, in exaggerated metres. */
  elevation: Float64Array;
  /** Whether that height is known; when not, the map keeps it on the ground. */
  grounded: boolean;
  /** Degrees clockwise from north, never a full turn from one sample to the next. */
  bearing: Float64Array;
  /** Metres from the camera to the point looked at. */
  range: Float64Array;
  /** Degrees from looking straight down. */
  pitch: Float64Array;
}

/** What a camera plan is worked out from. */
export interface PlanInput {
  path: FlightPath;
  /** The track's elevation, which the walker is drawn at. */
  profile: ElevationProfile | null;
  /** The relief around the track, which the camera keeps clear of. */
  ground: GroundSampler | null;
  exaggeration: number;
  /** The user's zoom on the chase: 2 flies twice as far back. */
  scale: number;
  /** Metres per second the walker flies at. */
  speed: number;
  frame: ViewFrame;
}

const MIN_STEP_M = 5;
const MAX_SAMPLES = 4000;
/** Switchbacks a few hundred metres long melt into the line of the climb. */
const SWITCHBACK_SIGMA_M = 150;
/** The heading is read from this far behind to well ahead. */
const LOOK_BEHIND_M = 400;
const MIN_LOOK_AHEAD_M = 1000;
const LOOK_AHEAD_S = 8;
/**
 * How widely each part of the course is smoothed: metres at scale 1, or
 * seconds of flight, whichever is the longer.
 */
const BEARING_SMOOTHING = { metres: 600, seconds: 4 };
const TARGET_SMOOTHING = { metres: 300, seconds: 2.5 };
const ELEVATION_SMOOTHING = { metres: 400, seconds: 3 };
const HEIGHT_SMOOTHING = { metres: 200, seconds: 1.5 };

/**
 * Works out the camera's course for a flight.
 * @param input - The track, the ground, the speed and the screen.
 * @returns The course.
 */
export function planCamera(input: PlanInput): CameraPlan {
  const { path, profile, ground, exaggeration, scale, speed, frame } = input;
  const count =
    path.length > 0
      ? Math.min(MAX_SAMPLES, Math.ceil(path.length / MIN_STEP_M) + 1)
      : 1;
  const step = count > 1 ? path.length / (count - 1) : 0;
  const local = localProjection(path.points[0] ?? { lat: 0, lng: 0 });
  const sigma = (smoothing: { metres: number; seconds: number }) =>
    step > 0
      ? Math.max(smoothing.metres * scale, smoothing.seconds * speed) / step
      : 0;
  const walker = sampleWalker(input, count, step, local);
  const bearing = planBearing(
    walker,
    step,
    sigma(BEARING_SMOOTHING),
    Math.max(MIN_LOOK_AHEAD_M, LOOK_AHEAD_S * speed),
  );
  const elevation = smoothSeries(walker.z, sigma(ELEVATION_SMOOTHING));
  const back = CHASE_BACK_M * scale;
  let heights: Float64Array = new Float64Array(count).fill(
    CHASE_HEIGHT_M * scale,
  );
  const fit = () =>
    fitTarget(
      { walker, elevation, bearing, back, heights, frame },
      sigma(TARGET_SMOOTHING),
    );
  let target = fit();
  if (ground) {
    const groundAt = (x: number, y: number) => {
      const metres = ground(local.lat(y), local.lng(x));
      return metres === null ? null : metres * exaggeration;
    };
    // The camera's height moves the box on the ground, which moves the
    // course, which moves the camera over other ground: twice is enough.
    for (let round = 0; round < 2; round++) {
      heights = planHeights(walker, target, bearing, {
        back,
        height: CHASE_HEIGHT_M * scale,
        groundAt,
        sigma: sigma(HEIGHT_SMOOTHING),
      });
      target = fit();
    }
  }
  const lat = new Float64Array(count);
  const lng = new Float64Array(count);
  const range = new Float64Array(count);
  const pitch = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    lat[index] = local.lat(target.y[index] ?? 0);
    lng[index] = local.lng(target.x[index] ?? 0);
    range[index] = Math.hypot(back, heights[index] ?? 0);
    pitch[index] = (Math.atan2(back, heights[index] ?? 0) * 180) / Math.PI;
  }
  return {
    step,
    lat,
    lng,
    elevation,
    grounded: profile !== null || ground !== null,
    bearing,
    range,
    pitch,
  };
}

// The direction the camera faces: the trail's from a little behind to well
// ahead, switchbacks smoothed out first, then the whole smoothed again so it
// turns slowly and never jerks into a turn.
function planBearing(
  walker: Course,
  step: number,
  sigma: number,
  lookAhead: number,
): Float64Array {
  const count = walker.x.length;
  const bearing = new Float64Array(count).fill(Number.NaN);
  if (step === 0) return bearing.fill(0);
  const x = smoothSeries(walker.x, SWITCHBACK_SIGMA_M / step);
  const y = smoothSeries(walker.y, SWITCHBACK_SIGMA_M / step);
  const behind = Math.round(LOOK_BEHIND_M / step);
  const ahead = Math.round(lookAhead / step);
  for (let index = 0; index < count; index++) {
    const from = Math.max(0, index - behind);
    const to = Math.min(count - 1, index + ahead);
    const dx = (x[to] ?? 0) - (x[from] ?? 0);
    const dy = (y[to] ?? 0) - (y[from] ?? 0);
    if (Math.hypot(dx, dy) >= 1) {
      bearing[index] = (Math.atan2(dx, dy) * 180) / Math.PI;
    }
  }
  fillGaps(bearing);
  unwrapDegrees(bearing);
  return smoothSeries(bearing, sigma);
}

// Where the walker is at each sample, in metres east, north and up.
function sampleWalker(
  { path, profile, ground, exaggeration }: PlanInput,
  count: number,
  step: number,
  local: LocalProjection,
): Course {
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const z = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    const distance = index === count - 1 ? path.length : index * step;
    const position = positionAt(path, distance);
    x[index] = local.x(position.lng);
    y[index] = local.y(position.lat);
    const metres = profile
      ? elevationAt(profile, distance)
      : (ground?.(position.lat, position.lng) ?? 0);
    z[index] = metres * exaggeration;
  }
  return { x, y, z };
}

// Carries each known direction over the unknown ones that follow it.
function fillGaps(degrees: Float64Array): void {
  let first = 0;
  while (first < degrees.length && Number.isNaN(degrees[first])) first++;
  if (first === degrees.length) {
    degrees.fill(0);
    return;
  }
  // Before the first known one, the first known one.
  let known = degrees[first] ?? 0;
  for (let index = 0; index < degrees.length; index++) {
    if (Number.isNaN(degrees[index])) degrees[index] = known;
    else known = degrees[index] ?? 0;
  }
}

interface LocalProjection {
  x: (lng: number) => number;
  y: (lat: number) => number;
  lat: (y: number) => number;
  lng: (x: number) => number;
}

// Metres east and north of a point, flat over the size of a track.
function localProjection(origin: LatLng): LocalProjection {
  const metresPerLat = 1 / metersToLatDegrees(1);
  const metresPerLng = 1 / metersToLngDegrees(1, origin.lat);
  return {
    x: (lng) => (lng - origin.lng) * metresPerLng,
    y: (lat) => (lat - origin.lat) * metresPerLat,
    lat: (y) => origin.lat + y / metresPerLat,
    lng: (x) => origin.lng + x / metresPerLng,
  };
}
