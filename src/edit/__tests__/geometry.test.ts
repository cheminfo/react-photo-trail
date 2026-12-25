import { expect, test } from 'vitest';

import {
  WHOLE_FRAME,
  cropPixels,
  fullCrop,
  isSameCrop,
  straightenedSize,
} from '../geometry.ts';

test('a straightened picture is cropped inside its empty corners', () => {
  const size = { width: 1000, height: 500 };
  const frame = straightenedSize(size, 10);
  const { width, height } = cropPixels(frame, fullCrop(size, 10));

  expect(frame).toStrictEqual({ width: 1072, height: 666 });
  expect({ width, height }).toStrictEqual({ width: 751, height: 375 });

  // The corners of the crop, turned back, touch the picture and stay inside.
  const radians = (10 * Math.PI) / 180;
  const reach =
    (width / 2) * Math.sin(radians) + (height / 2) * Math.cos(radians);

  expect(reach).toBeCloseTo(250, 0);
});

test('a picture that is not straightened keeps its size and its frame', () => {
  const size = { width: 1000, height: 500 };

  expect(straightenedSize(size, 0)).toStrictEqual(size);
  expect(fullCrop(size, 0)).toStrictEqual(WHOLE_FRAME);
});

test('a crop never leaves the picture', () => {
  const crop = { x: 0.999, y: 0, width: 0.001, height: 1 };

  expect(cropPixels({ width: 10, height: 10 }, crop)).toStrictEqual({
    left: 9,
    top: 0,
    width: 1,
    height: 10,
  });
});

test('two crops are the same up to a rounding step', () => {
  expect(isSameCrop(WHOLE_FRAME, { ...WHOLE_FRAME, height: 0.999_95 })).toBe(
    true,
  );
  expect(isSameCrop(WHOLE_FRAME, { ...WHOLE_FRAME, height: 0.999 })).toBe(
    false,
  );
});
