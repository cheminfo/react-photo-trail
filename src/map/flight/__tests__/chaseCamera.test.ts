import { expect, test } from 'vitest';

import { cameraAltitude } from '../chaseCamera.ts';

test('over flat ground the camera keeps its height above the walker', () => {
  expect(cameraAltitude(1000, 1000, [[0.5, 1000]], 500)).toBe(1500);
});

test('a slope rising behind the walker lifts the camera above it', () => {
  // The ground under the camera stands 600 m above the walker.
  expect(cameraAltitude(1000, 1600, [], 500)).toBe(1750);
});

test('a ridge between the camera and the walker lifts the line of sight', () => {
  // Halfway along, a ridge 400 m above the walker: the line must pass 75 m
  // over it, so the camera climbs to 1000 + 2 × (475) = 1950 m.
  expect(cameraAltitude(1000, 1000, [[0.5, 1400]], 500)).toBe(1950);
});

test('unknown ground leaves the height as asked', () => {
  expect(cameraAltitude(2000, null, [], 250)).toBe(2250);
});
