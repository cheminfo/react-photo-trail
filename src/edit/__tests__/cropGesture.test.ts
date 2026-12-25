import { expect, test } from 'vitest';

import type { CropDrag } from '../cropGesture.ts';
import {
  CORNERS,
  isDeliberateCrop,
  movedCrop,
  pointIn,
} from '../cropGesture.ts';

const BOX = { left: 100, top: 50, width: 400, height: 200 };
const MIDDLE = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };

function drag(handle: CropDrag['handle'], x: number, y: number): CropDrag {
  return { handle, start: { x, y }, from: MIDDLE };
}

test('a pointer is located inside the element, even from outside', () => {
  expect(pointIn(BOX, 300, 150)).toStrictEqual({ x: 0.5, y: 0.5 });
  expect(pointIn(BOX, 0, -400)).toStrictEqual({ x: 0, y: 0 });
  expect(pointIn(BOX, 5000, 5000)).toStrictEqual({ x: 1, y: 1 });
});

test('a new crop is drawn in any direction', () => {
  const crop = { x: 0.25, y: 0.5, width: 0.5, height: 0.25 };

  expect(movedCrop(drag('new', 0.25, 0.5), { x: 0.75, y: 0.75 })).toStrictEqual(
    crop,
  );
  expect(movedCrop(drag('new', 0.75, 0.75), { x: 0.25, y: 0.5 })).toStrictEqual(
    crop,
  );
});

test('a moved crop keeps its size and stops at the edge', () => {
  const held = drag('move', 0.5, 0.5);

  expect(movedCrop(held, { x: 0.625, y: 0.5 })).toStrictEqual({
    ...MIDDLE,
    x: 0.375,
  });
  expect(movedCrop(held, { x: 1, y: 0 })).toStrictEqual({
    ...MIDDLE,
    x: 0.5,
    y: 0,
  });
});

test('a corner keeps its distance to the finger, and the opposite one stays', () => {
  const opposite = {
    nw: [0.75, 0.75],
    ne: [0.25, 0.75],
    sw: [0.75, 0.25],
    se: [0.25, 0.25],
  };
  for (const corner of CORNERS) {
    const isWest = corner === 'nw' || corner === 'sw';
    // Grabbed an eighth inside the corner, and moved by an eighth.
    const start = isWest ? 0.375 : 0.625;
    const crop = movedCrop(drag(corner, start, 0.5), { x: 0.5, y: 0.5 });

    expect(crop.width).toBe(0.375);
    expect(crop.height).toBe(0.5);
    expect([
      isWest ? crop.x + crop.width : crop.x,
      corner.startsWith('n') ? crop.y + crop.height : crop.y,
    ]).toStrictEqual(opposite[corner]);
  }
});

test('a corner may cross the opposite one', () => {
  expect(movedCrop(drag('se', 0.75, 0.75), { x: 0, y: 0 })).toStrictEqual({
    x: 0,
    y: 0,
    width: 0.25,
    height: 0.25,
  });
});

test('a tap is not a crop', () => {
  expect(isDeliberateCrop({ ...MIDDLE, width: 0.01 })).toBe(false);
  expect(isDeliberateCrop({ ...MIDDLE, height: 0 })).toBe(false);
  expect(isDeliberateCrop({ ...MIDDLE, width: 0.05, height: 0.05 })).toBe(true);
});
