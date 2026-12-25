/**
 * Series sampled at equal steps along the flight, the way the camera plan
 * holds them, and the few operations the plan needs on them.
 */

/**
 * What a series is taken to be beyond its ends: carrying straight on, so a
 * straight course stays straight to its end, or held at its end value, so
 * nothing beyond is larger than what is there.
 */
export type SeriesEnds = 'extend' | 'hold';

/**
 * Smooths a series with a Gaussian, approximated by three running means.
 * @param values - The series.
 * @param sigma - The Gaussian's width, in samples.
 * @param ends - What the series is beyond its ends.
 * @returns A new, smoothed series.
 */
export function smoothSeries(
  values: Float64Array,
  sigma: number,
  ends: SeriesEnds = 'extend',
): Float64Array {
  const radius = meanRadius(sigma);
  let current = Float64Array.from(values);
  if (radius < 1 || values.length < 2) return current;
  let scratch = new Float64Array(values.length);
  const read = ends === 'extend' ? extended : held;
  for (let pass = 0; pass < 3; pass++) {
    runningMean(current, scratch, radius, read);
    [current, scratch] = [scratch, current];
  }
  return current;
}

/**
 * How far {@link smoothSeries} reaches: no sample further away has any weight.
 * @param sigma - The Gaussian's width, in samples.
 * @returns The reach, in samples.
 */
export function smoothingReach(sigma: number): number {
  return 3 * meanRadius(sigma);
}

/**
 * The largest value within a distance of each sample.
 * @param values - The series.
 * @param radius - How many samples on each side count.
 * @returns A new series, never below the given one.
 */
export function slidingMax(values: Float64Array, radius: number): Float64Array {
  const count = values.length;
  const result = new Float64Array(count);
  // Indices whose values decrease from head to tail: the head is the maximum.
  const queue = new Int32Array(count);
  let head = 0;
  let tail = 0;
  let next = 0;
  for (let index = 0; index < count; index++) {
    const end = Math.min(count - 1, index + radius);
    for (; next <= end; next++) {
      while (
        tail > head &&
        (values[queue[tail - 1] ?? 0] ?? 0) <= (values[next] ?? 0)
      ) {
        tail--;
      }
      queue[tail++] = next;
    }
    while ((queue[head] ?? 0) < index - radius) head++;
    result[index] = values[queue[head] ?? 0] ?? 0;
  }
  return result;
}

/**
 * Removes the full turns from a series of directions, so that two neighbours
 * never differ by more than half a turn and the series can be smoothed.
 * @param degrees - Directions, in degrees; changed in place.
 */
export function unwrapDegrees(degrees: Float64Array): void {
  for (let index = 1; index < degrees.length; index++) {
    const previous = degrees[index - 1] ?? 0;
    const value = degrees[index] ?? 0;
    degrees[index] = value + 360 * Math.round((previous - value) / 360);
  }
}

/**
 * The series between its samples, along a Catmull-Rom spline: it passes
 * through every sample, and its slope never jumps from one span to the next.
 * @param values - The series.
 * @param at - Where to read it, in samples; clamped to the series.
 * @returns The value there.
 */
export function sampleSeries(values: Float64Array, at: number): number {
  const last = values.length - 1;
  if (last <= 0) return values[0] ?? 0;
  const clamped = Math.min(last, Math.max(0, at));
  const index = Math.min(last - 1, Math.floor(clamped));
  const t = clamped - index;
  const p1 = values[index] ?? 0;
  const p2 = values[index + 1] ?? 0;
  // Beyond the ends, the series carries straight on.
  const p0 = index > 0 ? (values[index - 1] ?? 0) : 2 * p1 - p2;
  const p3 = index + 2 <= last ? (values[index + 2] ?? 0) : 2 * p2 - p1;
  return (
    p1 +
    0.5 *
      t *
      (p2 -
        p0 +
        t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
  );
}

// Three running means of width 2r + 1 spread a sample over a variance of r(r + 1).
function meanRadius(sigma: number): number {
  return Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
}

type Reader = (series: Float64Array, index: number) => number;

function runningMean(
  source: Float64Array,
  target: Float64Array,
  radius: number,
  read: Reader,
): void {
  const width = 2 * radius + 1;
  let sum = 0;
  for (let offset = -radius; offset <= radius; offset++) {
    sum += read(source, offset);
  }
  for (let index = 0; index < source.length; index++) {
    target[index] = sum / width;
    sum += read(source, index + radius + 1) - read(source, index - radius);
  }
}

// Beyond an end, the series held at its end value.
function held(series: Float64Array, index: number): number {
  return series[Math.min(series.length - 1, Math.max(0, index))] ?? 0;
}

// Beyond an end, the series turned about its end point, so it carries on.
function extended(series: Float64Array, index: number): number {
  const last = series.length - 1;
  if (index < 0) return 2 * (series[0] ?? 0) - held(series, -index);
  if (index > last) {
    return 2 * (series[last] ?? 0) - held(series, 2 * last - index);
  }
  return series[index] ?? 0;
}
