import { expect, test } from 'vitest';

import type { OrientationChange } from '../orientation.ts';
import {
  composeOrientation,
  isOrientationChange,
  orientationMatrix,
  reorientCrop,
  uprightSize,
} from '../orientation.ts';

const CHANGES: Record<OrientationChange, readonly number[]> = {
  'rotate-right': [0, 1, -1, 0],
  'rotate-left': [0, -1, 1, 0],
  'rotate-180': [-1, 0, 0, -1],
  'flip-horizontal': [-1, 0, 0, 1],
  'flip-vertical': [1, 0, 0, -1],
};

test('changing an orientation is drawing the old one, then the change', () => {
  for (const [change, matrix] of Object.entries(CHANGES)) {
    const [a = 0, b = 0, c = 0, d = 0] = matrix;
    for (let orientation = 1; orientation <= 8; orientation++) {
      const [aa, bb, cc, dd] = orientationMatrix(orientation);
      const composed = [
        a * aa + c * bb,
        b * aa + d * bb,
        a * cc + c * dd,
        b * cc + d * dd,
      ].map((value) => value + 0);
      const changed = composeOrientation(
        orientation,
        change as OrientationChange,
      );

      expect(orientationMatrix(changed)).toStrictEqual(composed);
    }
  }
});

test('an unknown orientation is read as upright', () => {
  expect(composeOrientation(0, 'rotate-right')).toBe(6);
  expect(orientationMatrix(9)).toStrictEqual([1, 0, 0, 1]);
});

test('a change is recognised by its name', () => {
  expect(isOrientationChange('rotate-180')).toBe(true);
  expect(isOrientationChange('toString')).toBe(false);
  expect(isOrientationChange(6)).toBe(false);
});

test('a quarter turn swaps the sides', () => {
  const size = { width: 2400, height: 1600 };

  expect(uprightSize(size, 6)).toStrictEqual({ width: 1600, height: 2400 });
  expect(uprightSize(size, 3)).toStrictEqual(size);
});

test('a crop follows its subject, and comes back', () => {
  const crop = { x: 0.125, y: 0.25, width: 0.5, height: 0.25 };
  const right = reorientCrop(crop, 'rotate-right');

  expect(right).toStrictEqual({ x: 0.5, y: 0.125, width: 0.25, height: 0.5 });
  expect(reorientCrop(right, 'rotate-left')).toStrictEqual(crop);

  for (const change of [
    'rotate-180',
    'flip-horizontal',
    'flip-vertical',
  ] as const) {
    const once = reorientCrop(crop, change);

    expect(once).not.toStrictEqual(crop);
    expect(reorientCrop(once, change)).toStrictEqual(crop);
  }
});
