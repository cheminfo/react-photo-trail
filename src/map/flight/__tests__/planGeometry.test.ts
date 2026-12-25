import { expect, test } from 'vitest';

import {
  forwardRange,
  lateralRange,
  middleBox,
  screenPosition,
  shrinkBox,
} from '../planGeometry.ts';

import { LANDSCAPE, PORTRAIT } from './planFixtures.ts';

const CHASE = { range: Math.hypot(1000, 500), pitch: 63.43 };

test('the box takes the middle share of the width and of the free band', () => {
  expect(middleBox(0, 0.8, 0.4)).toStrictEqual({
    left: 0.3,
    right: 0.7,
    top: 0.24,
    bottom: 0.56,
  });

  const box = shrinkBox({ left: 0.2, right: 0.6, top: 0.1, bottom: 0.5 }, 0.5);

  expect(box.left).toBeCloseTo(0.3, 12);
  expect(box.right).toBeCloseTo(0.5, 12);
  expect(box.top).toBeCloseTo(0.2, 12);
  expect(box.bottom).toBeCloseTo(0.4, 12);
});

test('the point looked at shows where the map has its centre', () => {
  expect(screenPosition(LANDSCAPE, CHASE, 0, 0, 0)).toStrictEqual({
    x: 0.5,
    y: 0.5,
  });
});

test('ahead is higher on screen, and further away is smaller', () => {
  const near = screenPosition(LANDSCAPE, CHASE, 100, -200, 0);
  const far = screenPosition(LANDSCAPE, CHASE, 100, 200, 0);

  expect(far.y).toBeLessThan(0.5);
  expect(near.y).toBeGreaterThan(0.5);
  expect(far.x - 0.5).toBeLessThan(near.x - 0.5);
});

test('the walker at the edge of the allowed range lands on the edge of the box', () => {
  for (const frame of [LANDSCAPE, PORTRAIT]) {
    const { box } = frame;
    for (const lens of [CHASE, { range: 3000, pitch: 30 }]) {
      for (const up of [0, 150, -300]) {
        const [nearest, farthest] = forwardRange(frame, box, lens, up);

        expect(screenPosition(frame, lens, 0, nearest, up).y).toBeCloseTo(
          box.bottom,
          9,
        );
        expect(screenPosition(frame, lens, 0, farthest, up).y).toBeCloseTo(
          box.top,
          9,
        );

        const [leftmost, rightmost] = lateralRange(frame, box, lens, 120, up);

        expect(screenPosition(frame, lens, leftmost, 120, up).x).toBeCloseTo(
          box.left,
          9,
        );
        expect(screenPosition(frame, lens, rightmost, 120, up).x).toBeCloseTo(
          box.right,
          9,
        );
      }
    }
  }
});

test('looking straight down, the ground is drawn to scale', () => {
  const lens = { range: 1000, pitch: 0 };
  const [nearest, farthest] = forwardRange(LANDSCAPE, LANDSCAPE.box, lens, 0);
  const tanHalf = Math.tan((LANDSCAPE.fov * Math.PI) / 360);

  expect(farthest).toBeCloseTo(
    (0.5 - LANDSCAPE.box.top) * 2 * tanHalf * 1000,
    9,
  );
  expect(nearest).toBeCloseTo(
    (0.5 - LANDSCAPE.box.bottom) * 2 * tanHalf * 1000,
    9,
  );
});

test('a box reaching the horizon lets the walker be as far ahead as it likes', () => {
  const lens = { range: 1000, pitch: 85 };
  const box = { left: 0.3, right: 0.7, top: 0, bottom: 0.6 };

  expect(forwardRange(LANDSCAPE, box, lens, 0)[1]).toBe(
    Number.POSITIVE_INFINITY,
  );
});
