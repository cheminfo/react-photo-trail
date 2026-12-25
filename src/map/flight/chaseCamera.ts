import { slidingMax, smoothSeries, smoothingReach } from './planSeries.ts';

/** How far behind the walker the camera flies, at scale 1. */
export const CHASE_BACK_M = 1000;
/** How far above the walker it flies, at scale 1. */
export const CHASE_HEIGHT_M = 500;
/** The least room left between the camera, or its line of sight, and the ground. */
const CLEARANCE_M = 150;
/** Where along the line of sight the ground is checked, from the camera. */
const SIGHT_SAMPLES = [0.25, 0.5, 0.75] as const;

/** Points along the flight, in metres east, north and up. */
export interface Course {
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
}

/** How the camera's height is planned. */
export interface HeightOptions {
  /** Metres the camera flies behind the point it looks at. */
  back: number;
  /** Metres above it, where nothing is in the way. */
  height: number;
  /** The ground in exaggerated metres at a point of the course's frame, or null. */
  groundAt: (x: number, y: number) => number | null;
  /** How widely the height is smoothed, in samples. */
  sigma: number;
}

/**
 * The camera's height above the point it looks at, along the whole flight:
 * high enough everywhere that neither the slope under it nor a ridge in
 * between hides the walker, and smooth — it starts climbing before the
 * ridge, rather than jumping when it gets there.
 * @param walker - The walker, at each sample.
 * @param target - The point looked at, at each sample.
 * @param bearing - The camera's heading, at each sample, in degrees.
 * @param options - The camera's place and the ground.
 * @param options.back - Metres behind the walker.
 * @param options.height - Metres above the walker.
 * @param options.groundAt - The ground at a sample.
 * @param options.sigma - How gradually the camera rises.
 * @returns Metres above the point looked at, at each sample.
 */
export function planHeights(
  walker: Course,
  target: Course,
  bearing: Float64Array,
  { back, height, groundAt, sigma }: HeightOptions,
): Float64Array {
  const count = walker.x.length;
  const required = new Float64Array(count);
  const sight: Array<[number, number]> = [];
  for (let index = 0; index < count; index++) {
    const radians = ((bearing[index] ?? 0) * Math.PI) / 180;
    const cameraX = (target.x[index] ?? 0) - Math.sin(radians) * back;
    const cameraY = (target.y[index] ?? 0) - Math.cos(radians) * back;
    const walkerX = walker.x[index] ?? 0;
    const walkerY = walker.y[index] ?? 0;
    const walkerZ = walker.z[index] ?? 0;
    sight.length = 0;
    for (const fraction of SIGHT_SAMPLES) {
      const ground = groundAt(
        cameraX + fraction * (walkerX - cameraX),
        cameraY + fraction * (walkerY - cameraY),
      );
      if (ground !== null) sight.push([fraction, ground]);
    }
    const altitude = cameraAltitude(
      walkerZ,
      groundAt(cameraX, cameraY),
      sight,
      (target.z[index] ?? 0) + height - walkerZ,
    );
    required[index] = altitude - (target.z[index] ?? 0);
  }
  // The largest need anywhere the smoothing reaches, smoothed: never below
  // what any sample needs.
  return smoothSeries(
    slidingMax(required, smoothingReach(sigma)),
    sigma,
    'hold',
  );
}

/**
 * The camera's altitude: its height above the walker, raised until it clears
 * the ground under it and every sampled point of its line of sight.
 * @param targetGround - Elevation of the walker, in metres.
 * @param cameraGround - Elevation under the camera, or null when unknown.
 * @param sight - `[fraction, elevation]` of the ground along the line of
 * sight, the fraction counted from the camera (0) to the walker (1).
 * @param height - The wanted height above the walker.
 * @returns Metres above sea level.
 */
export function cameraAltitude(
  targetGround: number,
  cameraGround: number | null,
  sight: ReadonlyArray<readonly [number, number]>,
  height: number,
): number {
  let altitude = targetGround + height;
  if (cameraGround !== null) {
    altitude = Math.max(altitude, cameraGround + CLEARANCE_M);
  }
  for (const [fraction, elevation] of sight) {
    // The line of sight at that fraction stands at
    // altitude·(1 − f) + targetGround·f, and must clear the ground by a
    // margin that shrinks to nothing at the walker.
    const keep = 1 - fraction;
    altitude = Math.max(
      altitude,
      (elevation + CLEARANCE_M * keep - fraction * targetGround) / keep,
    );
  }
  return altitude;
}
