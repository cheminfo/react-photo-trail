import { expect, test } from 'vitest';

import {
  bandPath,
  countBands,
  interiorPeak,
  sampleSize,
} from '../histogram.ts';

test('the copy is small, never enlarged, and never empty', () => {
  expect(sampleSize({ width: 4000, height: 3000 })).toStrictEqual({
    width: 220,
    height: 165,
  });
  expect(sampleSize({ width: 100, height: 50 })).toStrictEqual({
    width: 100,
    height: 50,
  });
  expect(sampleSize({ width: 1, height: 10_000 })).toStrictEqual({
    width: 1,
    height: 220,
  });
});

test('each channel is counted on its own, without the alpha', () => {
  const pixels = new Uint8ClampedArray([1, 2, 3, 255, 1, 5, 6, 128]);
  const [red, green, blue] = countBands(pixels);

  expect(red[1]).toBe(2);
  expect([green[2], green[5]]).toStrictEqual([1, 1]);
  expect([blue[3], blue[6]]).toStrictEqual([1, 1]);
  expect([red[255], red[128]]).toStrictEqual([0, 0]);
});

test('a transparent pixel is not counted', () => {
  const pixels = new Uint8ClampedArray([1, 2, 3, 0, 1, 2, 3, 1]);
  const [red, green, blue] = countBands(pixels);

  expect([red[1], green[2], blue[3]]).toStrictEqual([1, 1, 1]);
});

test('the peak ignores both ends, and never falls below one', () => {
  const band = new Uint32Array(256);
  band[0] = 1000;
  band[128] = 40;
  band[255] = 900;

  expect(interiorPeak([new Uint32Array(256), band])).toBe(40);
  expect(interiorPeak([])).toBe(1);
});

test('a band goes from the baseline, across the chart, and back', () => {
  const band = new Uint32Array(256);
  band[0] = 500;
  band[100] = 5;
  const points = bandPath(band, 10, { width: 255, height: 96 });

  expect(points).toHaveLength(258);
  expect(points[0]).toStrictEqual([0, 96]);
  expect(points[1]).toStrictEqual([0, 1]);
  expect(points[2]).toStrictEqual([1, 96]);
  expect(points[101]).toStrictEqual([100, 48.5]);
  expect(points[257]).toStrictEqual([255, 96]);
});
