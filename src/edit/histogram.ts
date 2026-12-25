import type { PixelSize } from './geometry.ts';

/** How often each value from 0 to 255 occurs, for red, green and blue. */
export type Bands = [red: Uint32Array, green: Uint32Array, blue: Uint32Array];

/** The long side of the copy the histogram is counted on. */
const SAMPLE_SIDE = 220;

/**
 * Measures a copy small enough to be counted again on every move of a slider.
 * @param size - The picture.
 * @returns The size of the copy, never larger than the picture.
 */
export function sampleSize(size: PixelSize): PixelSize {
  const scale = Math.min(1, SAMPLE_SIDE / Math.max(size.width, size.height));
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}

/**
 * Counts the values of each channel. A transparent pixel is not part of the
 * picture, and is left out.
 * @param pixels - Red, green, blue and alpha, as a canvas gives them.
 * @returns The three bands.
 */
export function countBands(pixels: Uint8ClampedArray): Bands {
  const red = new Uint32Array(256);
  const green = new Uint32Array(256);
  const blue = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    increment(red, pixels[i]);
    increment(green, pixels[i + 1]);
    increment(blue, pixels[i + 2]);
  }
  return [red, green, blue];
}

/**
 * Finds the tallest value to scale the chart to. The two ends are left out: a
 * clipped picture piles up there, and would flatten everything else.
 * @param bands - The bands.
 * @returns At least 1.
 */
export function interiorPeak(bands: readonly Uint32Array[]): number {
  let peak = 1;
  for (const band of bands) {
    for (let i = 1; i < 255; i++) {
      const count = band[i] ?? 0;
      if (count > peak) peak = count;
    }
  }
  return peak;
}

/**
 * Outlines a band, from the baseline and back to it.
 * @param band - The band.
 * @param peak - The count that reaches the top; more is drawn at the top too.
 * @param size - The chart.
 * @returns The corners of the shape.
 */
export function bandPath(
  band: Uint32Array,
  peak: number,
  size: PixelSize,
): Array<[x: number, y: number]> {
  const { width, height } = size;
  const points: Array<[number, number]> = [[0, height]];
  for (let i = 0; i < 256; i++) {
    const share = Math.min(1, (band[i] ?? 0) / peak);
    points.push([(i / 255) * width, height - share * (height - 1)]);
  }
  points.push([width, height]);
  return points;
}

function increment(band: Uint32Array, value = 0): void {
  band[value] = (band[value] ?? 0) + 1;
}
