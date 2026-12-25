import { expect, test } from 'vitest';

import { AUTO_COLOURS, autoColour } from '../autoColour.ts';
import type { ColourEdit } from '../colour.ts';
import { applyColour, compileColour, readColour } from '../colour.ts';
import type { Bands } from '../histogram.ts';
import { countBands } from '../histogram.ts';

type Pixel = [red: number, green: number, blue: number, alpha?: number];

/** A print whose black turned red, with a little dust and a few reflections. */
const FADED: Array<[pixel: Pixel, count: number]> = [
  [[0, 0, 0], 4],
  [[100, 20, 10], 496],
  [[250, 240, 220], 496],
  [[255, 255, 255], 4],
];

test('a faded print gets its black and its white back in every channel', () => {
  const colour = autoColour('faded', bandsOf(FADED));

  expect(colour).toStrictEqual({
    levels: { low: [0.392, 0.078, 0.039], high: [0.98, 0.941, 0.863] },
  });
  expect(correct([100, 20, 10], colour)).toStrictEqual([0, 0, 0]);
  expect(correct([250, 240, 220], colour)).toStrictEqual([255, 255, 255]);
});

test('the contrast is stretched without a change of colour', () => {
  expect(autoColour('contrast', bandsOf(FADED))).toStrictEqual({
    levels: { low: [0.039, 0.039, 0.039], high: [0.98, 0.98, 0.98] },
  });
});

test('the black and white is stretched, and has no colour left', () => {
  const colour = autoColour('grey', bandsOf(FADED));

  expect(colour).toStrictEqual({
    levels: { low: [0.392, 0.078, 0.039], high: [0.98, 0.941, 0.863] },
    saturation: 0,
  });

  const [red, green, blue] = correct([180, 90, 60], colour);

  expect([green, blue]).toStrictEqual([red, red]);
});

test('the colour of the light is taken off, and the black stays', () => {
  const colour = autoColour('white', bandsOf([[[200, 150, 100], 10]]));

  expect(colour).toStrictEqual({
    levels: { low: [0, 0, 0], high: [1, 0.75, 0.5] },
  });
  expect(correct([200, 150, 100], colour)).toStrictEqual([200, 200, 200]);
  expect(correct([0, 0, 0], colour)).toStrictEqual([0, 0, 0]);
});

test('a photo that needs nothing gets nothing', () => {
  const bands = bandsOf([
    [[0, 0, 0], 50],
    [[255, 255, 255], 50],
  ]);

  expect(allOf(bands)).toStrictEqual([
    undefined,
    undefined,
    undefined,
    { saturation: 0 },
  ]);
  expect(allOf(bandsOf([[[10, 20, 30, 0], 50]]))).toStrictEqual([
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
});

test('a photo in one colour is not stretched into noise', () => {
  expect(autoColour('faded', bandsOf([[[51, 51, 51], 50]]))).toStrictEqual({
    levels: { low: [0.2, 0.2, 0.2], high: [0.45, 0.45, 0.45] },
  });
});

test('a correction reads back the same once stored', () => {
  for (const auto of AUTO_COLOURS) {
    const colour = autoColour(auto, bandsOf(FADED));
    const stored = JSON.stringify(colour);

    expect(readColour(JSON.parse(stored))).toStrictEqual(colour);
  }
});

function allOf(bands: Bands): Array<ColourEdit | undefined> {
  return [
    autoColour('faded', bands),
    autoColour('white', bands),
    autoColour('contrast', bands),
    autoColour('grey', bands),
  ];
}

function bandsOf(parts: Array<[pixel: Pixel, count: number]>): Bands {
  const pixels: number[] = [];
  for (const [[red, green, blue, alpha = 255], count] of parts) {
    for (let i = 0; i < count; i++) pixels.push(red, green, blue, alpha);
  }
  return countBands(new Uint8ClampedArray(pixels));
}

function correct(pixel: Pixel, colour: ColourEdit | undefined): number[] {
  const [red, green, blue] = pixel;
  const pixels = new Uint8ClampedArray([red, green, blue, 255]);
  const transform = compileColour(colour);
  if (transform) applyColour(pixels, transform);
  return [...pixels.subarray(0, 3)];
}
