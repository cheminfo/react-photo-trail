import { expect, test } from 'vitest';

import { EMPTY_FRAME, pictureFrame, sameFrame } from '../pictureFrame.ts';

/** An <img> filling the stage, as the browser would report it. */
const BOX = {
  naturalWidth: 4000,
  naturalHeight: 3000,
  clientWidth: 1000,
  clientHeight: 800,
  offsetLeft: 0,
  offsetTop: 0,
};

test('pictureFrame letterboxes a wide picture into a taller box', () => {
  // 1000/4000 is the tighter fit, so the picture is 1000x750 with 25px bars.
  expect(pictureFrame(BOX)).toStrictEqual({
    left: 0,
    top: 25,
    width: 1000,
    height: 750,
  });
});

test('pictureFrame pillarboxes a tall picture', () => {
  expect(
    pictureFrame({ ...BOX, naturalWidth: 3000, naturalHeight: 4000 }),
  ).toStrictEqual({ left: 200, top: 0, width: 600, height: 800 });
});

test('pictureFrame never enlarges a small original', () => {
  // scale-down, not contain: a 200x200 picture is drawn at 200x200, centred.
  expect(
    pictureFrame({ ...BOX, naturalWidth: 200, naturalHeight: 200 }),
  ).toStrictEqual({ left: 400, top: 300, width: 200, height: 200 });
});

test('pictureFrame counts the element from where it sits', () => {
  expect(pictureFrame({ ...BOX, offsetLeft: 30, offsetTop: 40 })).toStrictEqual(
    {
      left: 30,
      top: 65,
      width: 1000,
      height: 750,
    },
  );
});

test('pictureFrame answers nothing when there is nothing to measure', () => {
  expect(pictureFrame({ ...BOX, naturalWidth: 0 })).toBeNull();
  expect(pictureFrame({ ...BOX, clientWidth: 0 })).toBeNull();
});

test('sameFrame is true only for the very same rectangle', () => {
  expect(sameFrame(EMPTY_FRAME, { left: 0, top: 0, width: 0, height: 0 })).toBe(
    true,
  );
  expect(sameFrame(EMPTY_FRAME, { ...EMPTY_FRAME, top: 0.5 })).toBe(false);
});
