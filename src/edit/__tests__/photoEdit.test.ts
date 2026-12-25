import { expect, test } from 'vitest';

import {
  editedSize,
  effectiveCrop,
  isNeutralEdit,
  isSameEdit,
  withColour,
  withColours,
  withCrop,
  withStraighten,
  withTurn,
} from '../photoEdit.ts';

const size = { width: 1200, height: 800 };
const crop = { x: 0.1, y: 0.2, width: 0.5, height: 0.4 };
const whole = { x: 0, y: 0, width: 1, height: 1 };

test('what goes back to its start leaves nothing', () => {
  const turned = withTurn(withTurn({}, 'rotate-right'), 'rotate-left');
  const straightened = withStraighten(withStraighten({}, 3), 0);
  const coloured = withColour(withColour({}, 'saturation', 2), 'saturation', 1);

  expect([turned, straightened, coloured]).toStrictEqual([{}, {}, {}]);
  expect(isNeutralEdit(turned)).toBe(true);
  expect(isNeutralEdit({ straighten: 3 })).toBe(false);
});

test('the corrections are replaced all at once, and nothing else is', () => {
  const edit = { straighten: 2, colour: { exposure: 0.5, tint: 0.1 } };

  expect(withColours(edit, { saturation: 0, black: 0 })).toStrictEqual({
    straighten: 2,
    colour: { saturation: 0 },
  });
  expect(withColours(edit, undefined)).toStrictEqual({ straighten: 2 });
});

test('the photo is measured once turned, straightened and cropped', () => {
  expect(editedSize({}, size)).toStrictEqual(size);
  expect(editedSize({ orientation: 6, crop }, size)).toStrictEqual({
    width: 400,
    height: 480,
  });
  expect(editedSize({ straighten: 10 }, size, true)).toStrictEqual({
    width: 1321,
    height: 996,
  });
  expect(editedSize({ straighten: 10 }, size)).toStrictEqual({
    width: 964,
    height: 642,
  });
});

test('a turn keeps the crop on its subject and the colours', () => {
  const edit = { straighten: 2, crop, colour: { exposure: 0.5 } };

  expect(withTurn(edit, 'flip-horizontal')).toStrictEqual({
    orientation: 2,
    straighten: -2,
    crop: { x: 0.4, y: 0.2, width: 0.5, height: 0.4 },
    colour: { exposure: 0.5 },
  });
});

test('a crop of the whole picture is no crop', () => {
  expect(withCrop({ crop }, whole, size)).toStrictEqual({});
  expect(withCrop({ crop }, null, size)).toStrictEqual({});
  expect(withCrop({}, crop, size)).toStrictEqual({ crop });
});

test('without a crop, a straightened picture loses its corners unless kept', () => {
  const edit = { straighten: 10 };

  expect(effectiveCrop(edit, size).width).toBeCloseTo(0.73, 2);
  expect(effectiveCrop(edit, size, true)).toStrictEqual(whole);
  expect(withCrop(edit, whole, size)).toStrictEqual({ ...edit, crop: whole });
  expect(withCrop(edit, whole, size, true)).toStrictEqual(edit);
});

test('two retouches are the same when they give the same picture', () => {
  expect(isSameEdit({ colour: { saturation: 1 } }, {})).toBe(true);
  expect(isSameEdit({ orientation: 1, straighten: 0 }, {})).toBe(true);
  expect(isSameEdit({ crop }, { crop: { ...crop } })).toBe(true);
  expect(isSameEdit({ crop }, {})).toBe(false);
  expect(isSameEdit({}, { straighten: 0.1 })).toBe(false);
  expect(isSameEdit({ orientation: 6 }, {})).toBe(false);
  expect(isSameEdit({ colour: { tint: 0.1 } }, {})).toBe(false);
});
