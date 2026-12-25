import { expect, test } from 'vitest';

import { buildProfile, elevationAt } from '../elevationProfile.ts';

test('the profile keeps the points that have an elevation, at their flight distance', () => {
  const profile = getProfile(
    [{ ele: 1000 }, {}, { ele: 1300 }, { ele: 1200 }],
    [0, 100, 250, 400],
  );

  expect(profile).toStrictEqual({
    distances: [0, 250, 400],
    elevations: [1000, 1300, 1200],
    length: 400,
    min: 1000,
    max: 1300,
    low: 1000,
    high: 1300,
  });
});

test('a flat walk is drawn in the middle of a 100 m range', () => {
  const profile = getProfile([{ ele: 1500 }, { ele: 1500 }], [0, 2000]);

  expect(profile?.low).toBe(1450);
  expect(profile?.high).toBe(1550);
});

test('no profile without two elevations', () => {
  expect(buildProfile([{ ele: 900 }, {}], [0, 50])).toBeNull();
  expect(buildProfile([], [])).toBeNull();
});

test('the elevation is interpolated between the points around a distance', () => {
  const profile = getProfile(
    [{ ele: 1000 }, { ele: 1300 }, { ele: 1200 }],
    [0, 300, 400],
  );

  expect(elevationAt(profile, 0)).toBe(1000);
  expect(elevationAt(profile, 100)).toBe(1100);
  expect(elevationAt(profile, 350)).toBe(1250);
  expect(elevationAt(profile, 400)).toBe(1200);
  expect(elevationAt(profile, 9999)).toBe(1200);
  expect(elevationAt(profile, -5)).toBe(1000);
});

test('a gap between segments, flown in no time, does not divide by zero', () => {
  const profile = getProfile(
    [{ ele: 1000 }, { ele: 1400 }, { ele: 1500 }],
    [0, 500, 500],
  );

  expect(elevationAt(profile, 500)).toBe(1500);
});

function getProfile(...args: Parameters<typeof buildProfile>) {
  const profile = buildProfile(...args);
  if (!profile) throw new Error('expected a profile');
  return profile;
}
