import { easeInOut } from './cameraShot.ts';
import type { Course } from './chaseCamera.ts';
import type { ScreenBox, ViewFrame } from './planGeometry.ts';
import {
  forwardRange,
  groundOffsetAt,
  lateralRange,
  shrinkBox,
} from './planGeometry.ts';
import { slidingMax, smoothSeries, smoothingReach } from './planSeries.ts';

/** How the camera sees the walker, at each sample of the flight. */
export interface FitInput {
  walker: Course;
  /** Height of the point looked at, in exaggerated metres. */
  elevation: Float64Array;
  /** The camera's heading, in degrees. */
  bearing: Float64Array;
  /** Metres the camera flies behind the point it looks at. */
  back: number;
  /** Metres above it. */
  heights: Float64Array;
  frame: ViewFrame;
}

/** Each level is smoothed half as widely as the one before; the last is the walker itself. */
const LEVELS = 7;
/** The share of the box the levels are chosen in, leaving room for the blend. */
const INNER_BOX = 0.8;
/** Rounds what the last correction leaves, in samples. */
const FINISH_SIGMA = 2;

/**
 * The point the camera looks at, all along the flight: the course that would
 * hold the walker in the middle of its box, smoothed as widely as it can be
 * while the walker stays in the box.
 *
 * That course is smoothed at several widths, and each stretch of the flight
 * takes the widest one that keeps the walker in the box. How widely is
 * itself smoothed, so the camera eases from a wide sweep into following a
 * bend more closely and back, never switching at once. Any blend of two
 * positions that keep the walker in the box keeps it there too.
 * @param input - The walker and the camera, at each sample.
 * @param sigma - The widest smoothing, in samples.
 * @returns The point looked at, at each sample.
 */
export function fitTarget(input: FitInput, sigma: number): Course {
  const { walker, elevation, frame } = input;
  const count = walker.x.length;
  const middle = middleCourse(input);
  const levels: Array<{ x: Float64Array; y: Float64Array }> = [];
  for (let level = 0; level < LEVELS; level++) {
    const width = level === LEVELS - 1 ? 0 : sigma / 2 ** level;
    levels.push({
      x: smoothSeries(middle.x, width),
      y: smoothSeries(middle.y, width),
    });
  }
  const inner = shrinkBox(frame.box, INNER_BOX);
  const needed = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    let level = 0;
    while (
      level < LEVELS - 1 &&
      fitInBox(
        input,
        inner,
        index,
        levels[level]?.x[index] ?? 0,
        levels[level]?.y[index] ?? 0,
      ) !== null
    ) {
      level++;
    }
    needed[index] = level;
  }
  // Never less closely than any sample nearby needs, and changing gradually.
  const blend = sigma / 2;
  const detail = smoothSeries(
    slidingMax(needed, smoothingReach(blend)),
    blend,
    'hold',
  );
  const target: Course = {
    x: new Float64Array(count),
    y: new Float64Array(count),
    z: elevation,
  };
  for (let index = 0; index < count; index++) {
    // Clamped: the smoothing may leave a level a rounding error below 0.
    const level = Math.min(LEVELS - 1, Math.max(0, detail[index] ?? 0));
    const low = Math.floor(level);
    const high = Math.min(LEVELS - 1, low + 1);
    // Eased, so the course's slope never jumps as it passes a level.
    const weight = easeInOut(level - low);
    const from = levels[low];
    const to = levels[high];
    if (!from || !to) continue;
    target.x[index] =
      (from.x[index] ?? 0) +
      weight * ((to.x[index] ?? 0) - (from.x[index] ?? 0));
    target.y[index] =
      (from.y[index] ?? 0) +
      weight * ((to.y[index] ?? 0) - (from.y[index] ?? 0));
  }
  keepWalkerIn(input, frame.box, target);
  target.x = smoothSeries(target.x, FINISH_SIGMA);
  target.y = smoothSeries(target.y, FINISH_SIGMA);
  keepWalkerIn(input, frame.box, target);
  return target;
}

// Where to look for the walker to show right in the middle of its box.
function middleCourse(input: FitInput): { x: Float64Array; y: Float64Array } {
  const { walker, elevation, bearing, frame } = input;
  const { box } = frame;
  const x = new Float64Array(walker.x.length);
  const y = new Float64Array(walker.x.length);
  for (let index = 0; index < x.length; index++) {
    const radians = ((bearing[index] ?? 0) * Math.PI) / 180;
    const sin = Math.sin(radians);
    const cos = Math.cos(radians);
    const [right, forward] = groundOffsetAt(
      frame,
      lensAt(input, index),
      (walker.z[index] ?? 0) - (elevation[index] ?? 0),
      (box.left + box.right) / 2,
      (box.top + box.bottom) / 2,
    );
    // Beyond the horizon there is no such place: look at the walker itself.
    const ahead = Number.isFinite(forward) ? forward : 0;
    const across = Number.isFinite(right) ? right : 0;
    x[index] = (walker.x[index] ?? 0) - (across * cos + ahead * sin);
    y[index] = (walker.y[index] ?? 0) - (ahead * cos - across * sin);
  }
  return { x, y };
}

// How the camera looks at its point, at a sample.
function lensAt({ back, heights }: FitInput, index: number) {
  const height = heights[index] ?? 0;
  return {
    range: Math.hypot(back, height),
    pitch: (Math.atan2(back, height) * 180) / Math.PI,
  };
}

// Moves each point looked at just enough for the walker to show in the box.
function keepWalkerIn(input: FitInput, box: ScreenBox, target: Course): void {
  for (let index = 0; index < target.x.length; index++) {
    const fitted = fitInBox(
      input,
      box,
      index,
      target.x[index] ?? 0,
      target.y[index] ?? 0,
    );
    if (fitted) [target.x[index], target.y[index]] = fitted;
  }
}

// Where to look instead, at a sample, for the walker to show in the box.
// Returns The nearest point that does, or null when this one already does.
function fitInBox(
  input: FitInput,
  box: ScreenBox,
  index: number,
  x: number,
  y: number,
): [number, number] | null {
  const { walker, elevation, bearing, frame } = input;
  const radians = ((bearing[index] ?? 0) * Math.PI) / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  const dx = (walker.x[index] ?? 0) - x;
  const dy = (walker.y[index] ?? 0) - y;
  const up = (walker.z[index] ?? 0) - (elevation[index] ?? 0);
  const forward = dx * sin + dy * cos;
  const right = dx * cos - dy * sin;
  const lens = lensAt(input, index);
  const [nearest, farthest] = forwardRange(frame, box, lens, up);
  const fitForward = Math.min(farthest, Math.max(nearest, forward));
  const [leftmost, rightmost] = lateralRange(frame, box, lens, fitForward, up);
  const fitRight = Math.min(rightmost, Math.max(leftmost, right));
  if (fitForward === forward && fitRight === right) return null;
  return [
    (walker.x[index] ?? 0) - (fitRight * cos + fitForward * sin),
    (walker.y[index] ?? 0) - (fitForward * cos - fitRight * sin),
  ];
}
