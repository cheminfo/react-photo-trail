import { expect, test } from 'vitest';

import {
  buildFlightPath,
  easeBearing,
  flightSpeed,
  headingAt,
  positionAt,
} from '../flightPath.ts';

// Two segments heading north along a meridian, ~111 m per 0.001°, with a gap
// between them that the flight must not count.
const SEGMENTS = [
  [
    { lat: 46, lng: 7 },
    { lat: 46.001, lng: 7 },
    { lat: 46.002, lng: 7 },
  ],
  [
    { lat: 46.01, lng: 7 },
    { lat: 46.011, lng: 7 },
  ],
];
const PATH = buildFlightPath(SEGMENTS.flat(), SEGMENTS);

test('the gap between segments adds no distance', () => {
  expect(PATH.distances).toHaveLength(5);
  expect(PATH.distances[3]).toBe(PATH.distances[2]);
  expect(PATH.length).toBeCloseTo(333.6, 1);
});

test('a position between two points is interpolated', () => {
  const half = (PATH.distances[1] ?? 0) / 2;
  const position = positionAt(PATH, half);

  expect(position.index).toBe(0);
  expect(position.lat).toBeCloseTo(46.0005, 9);
  expect(position.lng).toBe(7);
});

test('positions before the start and past the end are clamped', () => {
  expect(positionAt(PATH, -50)).toStrictEqual({ lat: 46, lng: 7, index: 0 });
  expect(positionAt(PATH, 10_000)).toStrictEqual({
    lat: 46.011,
    lng: 7,
    index: 4,
  });
});

test('the heading follows the trail, and a single point has none', () => {
  expect(headingAt(PATH, 50)).toBeCloseTo(0, 6);

  const still = buildFlightPath([{ lat: 46, lng: 7 }], [[{ lat: 46, lng: 7 }]]);

  expect(headingAt(still, 0)).toBeNull();
});

test('the bearing turns the short way round', () => {
  // From 350° to 10° is a 20° turn through north, never 340° the other way.
  const turned = 20 * (1 - Math.exp(-1));

  expect(easeBearing(350, 10, 1200, 1200)).toBeCloseTo(350 + turned - 360, 9);
  expect(easeBearing(10, 350, 1200, 1200)).toBeCloseTo(10 - turned + 360, 9);
  expect(easeBearing(90, 90, 16)).toBe(90);
});

test('a flight lasts between 15 s and a minute and a half at ×1', () => {
  expect(1000 / flightSpeed(1000)).toBeCloseTo(15, 9);
  expect(15_000 / flightSpeed(15_000)).toBeCloseTo(45, 9);
  expect(60_000 / flightSpeed(60_000)).toBeCloseTo(90, 9);
});
