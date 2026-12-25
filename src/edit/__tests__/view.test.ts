import { expect, test } from 'vitest';

import {
  MAX_ZOOM,
  fittedSize,
  placeFrame,
  wheelZoom,
  withinLimit,
  withinZoom,
  zoomAbout,
} from '../view.ts';

const FRAME = { width: 4000, height: 3000 };
const ROOM = { width: 800, height: 600 };

// Where a point on screen lands in the frame, which is what a zoom must keep.
function fractionAt(place: { left: number; width: number }, x: number): number {
  return (x - place.left) / place.width;
}

test('fittedSize letterboxes the frame into the room', () => {
  expect(fittedSize(FRAME, ROOM)).toStrictEqual({ width: 800, height: 600 });
  // A wider room leaves bars at the sides rather than stretching the picture.
  expect(fittedSize(FRAME, { width: 1000, height: 600 })).toStrictEqual({
    width: 800,
    height: 600,
  });
});

test('fittedSize answers a box, not a NaN, on the first frame of a mount', () => {
  expect(fittedSize(FRAME, { width: 0, height: 0 })).toStrictEqual({
    width: 0,
    height: 0,
  });
  expect(fittedSize(FRAME, { width: 0, height: 600 })).toStrictEqual({
    width: 0,
    height: 0,
  });
  expect(fittedSize(FRAME, { width: Number.NaN, height: 600 })).toStrictEqual({
    width: 0,
    height: 0,
  });
});

test('withinLimit pins the picture to the edge and centres it when it fits', () => {
  expect(withinLimit(50, 30)).toBe(30);
  expect(withinLimit(-50, 30)).toBe(-30);
  expect(withinLimit(10, 30)).toBe(10);
  // A negative limit means the picture is smaller than the room: it centres.
  expect(withinLimit(10, -5)).toBe(0);
  // Exactly the room's size: nowhere to go, and the sign of the zero it lands
  // on follows the sign it came from — harmless, since it is only ever added.
  expect(withinLimit(-10, 0)).toBe(-0);
  expect(withinLimit(10, 0)).toBe(0);
});

test('withinZoom keeps the zoom between the whole frame and MAX_ZOOM', () => {
  expect(MAX_ZOOM).toBe(6);
  expect(withinZoom(0.5)).toBe(1);
  expect(withinZoom(3)).toBe(3);
  expect(withinZoom(10)).toBe(6);
});

test('placeFrame letterboxes, then zooms, then clamps the pan', () => {
  expect(placeFrame(FRAME, ROOM, { zoom: 1, panX: 0, panY: 0 })).toStrictEqual({
    width: 800,
    height: 600,
    left: 0,
    top: 0,
    offsetX: 0,
    offsetY: 0,
  });
  // Panned far past the edge at ×2: the offset stops at half the overflow.
  expect(
    placeFrame(FRAME, ROOM, { zoom: 2, panX: 1000, panY: 0 }),
  ).toStrictEqual({
    width: 1600,
    height: 1200,
    left: 0,
    top: -300,
    offsetX: 400,
    offsetY: 0,
  });
});

test('placeFrame survives the unmeasured room every mount starts with', () => {
  expect(
    placeFrame(FRAME, { width: 0, height: 0 }, { zoom: 1, panX: 0, panY: 0 }),
  ).toStrictEqual({
    width: 0,
    height: 0,
    left: 0,
    top: 0,
    offsetX: 0,
    offsetY: 0,
  });
});

test('zoomAbout leaves the point under the cursor where it was, zooming in', () => {
  const before = { zoom: 1, panX: 0, panY: 0 };
  const after = zoomAbout(FRAME, ROOM, before, 2, 200, 150);

  expect(after).toStrictEqual({ zoom: 2, panX: 200, panY: 150 });

  const was = placeFrame(FRAME, ROOM, before);
  const now = placeFrame(FRAME, ROOM, after);

  expect(fractionAt(was, 200)).toBe(0.25);
  expect(fractionAt(now, 200)).toBe(0.25);
  expect(fractionAt({ left: now.top, width: now.height }, 150)).toBe(0.25);
});

test('zoomAbout leaves the point under the cursor where it was, zooming out', () => {
  const before = { zoom: 2, panX: 200, panY: 150 };
  const after = zoomAbout(FRAME, ROOM, before, 1, 200, 150);

  expect(after).toStrictEqual({ zoom: 1, panX: 0, panY: 0 });

  expect(fractionAt(placeFrame(FRAME, ROOM, before), 200)).toBe(0.25);
  expect(fractionAt(placeFrame(FRAME, ROOM, after), 200)).toBe(0.25);
});

test('zoomAbout reads the clamped offset, not the raw pan it came from', () => {
  // A pan already far past its clamp: the picture is at +400, not at +10000,
  // and zooming has to carry on from where the picture actually is.
  const before = { zoom: 2, panX: 10_000, panY: 0 };
  const after = zoomAbout(FRAME, ROOM, before, 3, 400, 300);

  expect(after).toStrictEqual({ zoom: 3, panX: 600, panY: 0 });

  expect(fractionAt(placeFrame(FRAME, ROOM, before), 400)).toBe(0.25);
  expect(fractionAt(placeFrame(FRAME, ROOM, after), 400)).toBe(0.25);
});

test('wheelZoom answers a mouse notch, a line-mode wheel and a trackpad pinch', () => {
  expect(
    wheelZoom(1, { deltaY: -100, deltaMode: 0, ctrlKey: false }),
  ).toBeCloseTo(1.221_402_758_160_169_9, 14);
  // Three lines, each counted as 16 pixels.
  expect(
    wheelZoom(1, { deltaY: -3, deltaMode: 1, ctrlKey: false }),
  ).toBeCloseTo(1.100_759_063_993_978_8, 14);
  // A pinch arrives as a ctrlKey wheel and gets the five-times sharper curve.
  expect(
    wheelZoom(1, { deltaY: -10, deltaMode: 0, ctrlKey: true }),
  ).toBeCloseTo(1.105_170_918_075_647_7, 14);
  expect(
    wheelZoom(2, { deltaY: 120, deltaMode: 0, ctrlKey: false }),
  ).toBeCloseTo(1.573_255_722_133_106_7, 14);
});

test('wheelZoom stops at both ends however hard the wheel is turned', () => {
  expect(wheelZoom(5, { deltaY: -1000, deltaMode: 0, ctrlKey: false })).toBe(6);
  expect(wheelZoom(1, { deltaY: 1000, deltaMode: 0, ctrlKey: false })).toBe(1);
});

test('a ceiling from the picture replaces the flat six', () => {
  expect(withinZoom(10, 12)).toBe(10);
  expect(withinZoom(20, 12)).toBe(12);
  expect(
    wheelZoom(10, { deltaY: -1000, deltaMode: 0, ctrlKey: false }, 12),
  ).toBe(12);
  // Nothing passes one, so the editor is unchanged.
  expect(wheelZoom(10, { deltaY: -1000, deltaMode: 0, ctrlKey: false })).toBe(
    6,
  );
});
