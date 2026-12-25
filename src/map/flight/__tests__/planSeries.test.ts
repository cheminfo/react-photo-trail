import { expect, test } from 'vitest';

import {
  sampleSeries,
  slidingMax,
  smoothSeries,
  smoothingReach,
  unwrapDegrees,
} from '../planSeries.ts';

test('smoothing leaves a straight line straight', () => {
  const line = Float64Array.from({ length: 50 }, (_, index) => 3 * index - 7);
  const smoothed = smoothSeries(line, 4);
  for (let index = 15; index < 35; index++) {
    expect(smoothed[index]).toBeCloseTo(line[index] ?? Number.NaN, 9);
  }
});

test('smoothing melts a zigzag into its middle line', () => {
  const zigzag = Float64Array.from({ length: 60 }, (_, index) =>
    index % 2 === 0 ? 1 : -1,
  );
  const smoothed = smoothSeries(zigzag, 3);
  for (let index = 10; index < 50; index++) {
    expect(Math.abs(smoothed[index] ?? Number.NaN)).toBeLessThan(0.01);
  }
});

test('smoothing reaches exactly as far as it says', () => {
  const impulse = new Float64Array(101);
  impulse[50] = 1;
  const reach = smoothingReach(4);
  const smoothed = smoothSeries(impulse, 4);

  expect(reach).toBe(12);
  expect(smoothed[50 - reach]).toBeGreaterThan(0);
  expect(smoothed[50 + reach]).toBeGreaterThan(0);
  expect(smoothed[50 - reach - 1]).toBe(0);
  expect(smoothed[50 + reach + 1]).toBe(0);
});

test('the sliding maximum holds each peak over its radius', () => {
  const values = Float64Array.from([1, 5, 2, 0, 0, 3]);

  expect(Array.from(slidingMax(values, 1))).toStrictEqual([5, 5, 5, 2, 3, 3]);
  expect(Array.from(slidingMax(values, 0))).toStrictEqual([1, 5, 2, 0, 0, 3]);
});

test('directions are unwrapped so neighbours never differ by half a turn', () => {
  const degrees = Float64Array.from([350, 10, 30, 200, 10]);
  unwrapDegrees(degrees);

  expect(Array.from(degrees)).toStrictEqual([350, 370, 390, 560, 730]);
});

test('a series is read through its samples, exactly along a line', () => {
  const values = Float64Array.from([0, 2, 4, 6]);

  expect(sampleSeries(values, 2)).toBe(4);
  expect(sampleSeries(values, 1.5)).toBeCloseTo(3, 12);
  expect(sampleSeries(values, 0.25)).toBeCloseTo(0.5, 12);
  expect(sampleSeries(values, -1)).toBe(0);
  expect(sampleSeries(values, 9)).toBe(6);
  expect(sampleSeries(Float64Array.from([5]), 3)).toBe(5);
});
