import type { ColourEdit } from './colour.ts';
import { readColour } from './colour.ts';
import type { Bands } from './histogram.ts';
import type { Triple } from './levels.ts';

/** What a correction worked out from the photo is for. */
export type AutoColour = 'faded' | 'white' | 'contrast' | 'grey';

export const AUTO_COLOURS: readonly AutoColour[] = [
  'faded',
  'white',
  'contrast',
  'grey',
];

/** The share of the photo that dust and reflections may take at each end. */
const CLIPPED_SHARE = 0.005;
/** High enough for the bright parts, which show the colour of the light best. */
const WHITE_POWER = 6;

/**
 * Works out a correction from the photo.
 *
 * - `faded` stretches each channel on its own, for a print that turned red or
 *   yellow.
 * - `white` takes off the colour of the light and keeps the shadows.
 * - `contrast` stretches the three channels alike, so the colours stay.
 * - `grey` does what `faded` does and drains the colours, for a black and white
 *   print that turned yellow.
 * @param auto - What to correct.
 * @param bands - The three bands of the photo, before any correction.
 * @returns The correction, or undefined when there is nothing to correct.
 */
export function autoColour(
  auto: AutoColour,
  bands: Bands,
): ColourEdit | undefined {
  const total = countPixels(bands[0]);
  if (total === 0) return undefined;
  if (auto === 'white') {
    return readColour({ levels: { low: [0, 0, 0], high: lightOf(bands) } });
  }
  const low = eachChannel(bands, (band) =>
    valueReached(band, total * CLIPPED_SHARE),
  );
  const high = eachChannel(bands, (band) =>
    valueReached(band, total * (1 - CLIPPED_SHARE)),
  );
  if (auto === 'contrast') {
    low.fill(Math.min(...low));
    high.fill(Math.max(...high));
  }
  return readColour({
    levels: { low, high },
    saturation: auto === 'grey' ? 0 : 1,
  });
}

// The strongest channel of the light is 1.
function lightOf(bands: Bands): Triple {
  const light = eachChannel(bands, (band) => {
    let sum = 0;
    for (let value = 1; value < 256; value++) {
      sum += (band[value] ?? 0) * (value / 255) ** WHITE_POWER;
    }
    return sum ** (1 / WHITE_POWER);
  });
  const strongest = Math.max(...light) || 1;
  return [
    rounded(light[0] / strongest),
    rounded(light[1] / strongest),
    rounded(light[2] / strongest),
  ];
}

// As a fraction of full scale.
function valueReached(band: Uint32Array, wanted: number): number {
  let count = 0;
  for (let value = 0; value < 256; value++) {
    count += band[value] ?? 0;
    if (count > wanted) return rounded(value / 255);
  }
  return 1;
}

function countPixels(band: Uint32Array): number {
  let count = 0;
  for (let value = 0; value < 256; value++) count += band[value] ?? 0;
  return count;
}

function eachChannel(
  bands: Bands,
  measure: (band: Uint32Array) => number,
): Triple {
  return [measure(bands[0]), measure(bands[1]), measure(bands[2])];
}

// To a quarter of a grey level, so that a stored correction reads back the same.
function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}
