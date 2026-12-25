import { expect, test } from 'vitest';

import { findNearestPoint, findPhotoPoint } from '../placePhoto.ts';

const MINUTE = 60_000;
// Out to the north and back along the same meridian, one point per minute.
const points = [46, 46.001, 46.002, 46.003, 46.002, 46.001, 46].map((lat) => ({
  lat,
  lng: 7,
}));
const line = {
  points,
  times: Float64Array.from(points, (_, minute) => minute * MINUTE),
};
const untimed = { points, times: new Float64Array(7).fill(Number.NaN) };

test('the time puts a photo on the leg it was taken on', () => {
  const position = { lat: 46.001, lng: 7 };

  expect(findPhotoPoint(line, { takenAt: 1.1 * MINUTE, position })).toBe(1);
  expect(findPhotoPoint(line, { takenAt: 5.1 * MINUTE, position })).toBe(5);
  expect(findPhotoPoint(line, { takenAt: 5.1 * MINUTE, position: null })).toBe(
    5,
  );
});

test('the position decides when the clock is wrong or missing', () => {
  const position = { lat: 46.003, lng: 7 };

  expect(findPhotoPoint(line, { takenAt: 60 * MINUTE, position })).toBe(3);
  expect(findPhotoPoint(line, { takenAt: null, position })).toBe(3);
  expect(findPhotoPoint(line, { takenAt: Number.NaN, position })).toBe(3);
  expect(findPhotoPoint(untimed, { takenAt: MINUTE, position })).toBe(3);
});

test('a photo taken before, after or elsewhere is not on the track', () => {
  const position = { lat: 46.003, lng: 7 };
  const away = { lat: 46.02, lng: 7 };
  const options = { marginMs: 30 * MINUTE, maxMeters: 500 };

  expect(
    findPhotoPoint(line, { takenAt: 60 * MINUTE, position }, options),
  ).toBeNull();
  expect(
    findPhotoPoint(line, { takenAt: -29 * MINUTE, position: null }, options),
  ).toBe(0);
  expect(
    findPhotoPoint(line, { takenAt: null, position: away }, options),
  ).toBeNull();
  expect(findPhotoPoint(line, { takenAt: null, position: null })).toBeNull();
});

test('the nearest point of a road taken twice is the first one', () => {
  expect(findNearestPoint(points, { lat: 46.001, lng: 7.0001 })).toBe(1);
  expect(findNearestPoint(points, { lat: 46.01, lng: 7 }, 500)).toBeNull();
  expect(findNearestPoint([], { lat: 46, lng: 7 })).toBeNull();
});
