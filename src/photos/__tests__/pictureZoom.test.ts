import { expect, test } from 'vitest';

import type { PixelBox } from '../../edit/geometry.ts';
import type { Camera } from '../../edit/view.ts';
import {
  RESTING,
  heldPan,
  isResting,
  pannedBy,
  placedPicture,
  zoomAt,
} from '../pictureZoom.ts';

// A 1000x800 stage with an 800x800 picture letterboxed in the middle of it.
const room = { width: 1000, height: 800 };
const frame: PixelBox = { left: 100, top: 0, width: 800, height: 800 };

test('an untouched picture is at rest, in the rectangle it was measured in', () => {
  expect(isResting(RESTING)).toBe(true);
  expect(placedPicture(frame, room, RESTING)).toStrictEqual(frame);
});

test('the pan is pinned to the edges the picture covers', () => {
  const camera: Camera = { zoom: 2, panX: 9999, panY: -9999 };

  // 1600 wide in a 1000 room leaves 300 either side; 1600 tall in 800 leaves 400.
  expect(heldPan(frame, room, camera)).toStrictEqual({ x: 300, y: -400 });
});

test('a picture smaller than the stage stays in the middle', () => {
  expect(heldPan(frame, room, { zoom: 1, panX: 200, panY: 200 })).toStrictEqual(
    {
      x: 0,
      y: 0,
    },
  );
});

test('a zoomed picture is laid out at the size it is drawn at, not scaled', () => {
  // 800x800 at 2x is 1600x1600, centred in the 1000x800 room and slid 50 right.
  expect(
    placedPicture(frame, room, { zoom: 2, panX: 50, panY: 0 }),
  ).toStrictEqual({
    left: -250,
    top: -400,
    width: 1600,
    height: 1600,
  });
});

test('zooming about a point leaves what is under it where it was', () => {
  // 200px left of the middle of the stage, at 2x: the point moves out to 400,
  // so the picture slides back by the 200 it gained.
  expect(zoomAt(frame, room, RESTING, 2, 300, 400)).toStrictEqual({
    zoom: 2,
    panX: 200,
    panY: 0,
  });
});

test('zooming about the middle moves nothing', () => {
  expect(zoomAt(frame, room, RESTING, 3, 500, 400)).toStrictEqual({
    zoom: 3,
    panX: 0,
    panY: 0,
  });
});

test('a drag adds to where the picture actually is, not to a pan past the edge', () => {
  const from: Camera = { zoom: 2, panX: 9999, panY: 0 };

  expect(pannedBy(from, -100, 25, frame, room)).toStrictEqual({
    zoom: 2,
    panX: 200,
    panY: 25,
  });
});
