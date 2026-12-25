import { expect, test } from 'vitest';

import type { ColourEdit, ColourTransform } from '../colour.ts';
import {
  applyColour,
  colourMatrixValues,
  compileColour,
  isNeutralColour,
  isSameColour,
  readColour,
} from '../colour.ts';
import type { ColourLevels } from '../levels.ts';

test('each correction moves the pixels its own way', () => {
  expect(correct({ exposure: 1 })).toStrictEqual([255, 200, 100, 255]);
  expect(correct({ saturation: 0 })).toStrictEqual([118, 118, 118, 255]);
  expect(correct({ temperature: 1 })).toStrictEqual([255, 100, 35, 255]);
  expect(correct({ contrast: 1 })).toStrictEqual([255, 72, 0, 255]);
  expect(correct({ black: 0.2 })).toStrictEqual([251, 151, 101, 255]);
});

test('the levels stretch each channel before the other corrections', () => {
  const levels: ColourLevels = { low: [0.4, 0, 0], high: [1, 1, 0.4] };

  // 200, 100 and 50 become 163.3, 100 and 125, which is then doubled.
  expect(correct({ levels })).toStrictEqual([163, 100, 125, 255]);
  expect(correct({ levels, exposure: 1 })).toStrictEqual([255, 200, 250, 255]);
  expect(correct({ levels, saturation: 0 })).toStrictEqual([
    115, 115, 115, 255,
  ]);
});

test('a neutral correction compiles to nothing', () => {
  expect(compileColour({ saturation: 1, exposure: 0 })).toBeNull();
  expect(compileColour(null)).toBeNull();
  expect(isNeutralColour({ saturation: 0 })).toBe(false);
  expect(isSameColour({ saturation: 1 }, undefined)).toBe(true);
  expect(isSameColour({ exposure: 0.1 }, { exposure: 0.2 })).toBe(false);
});

test('two corrections with other levels are not the same', () => {
  const levels: ColourLevels = { low: [0.1, 0, 0], high: [1, 1, 1] };

  expect(isSameColour({ levels }, {})).toBe(false);
  expect(isSameColour({ levels }, { levels: { ...levels } })).toBe(true);
  expect(isNeutralColour({ levels: { low: [0, 0, 0], high: [1, 1, 1] } })).toBe(
    true,
  );
});

test('a stored correction is read without what makes no sense', () => {
  expect(
    readColour({ exposure: 9, saturation: -1, tint: 'a', black: 0, other: 1 }),
  ).toStrictEqual({ exposure: 2, saturation: 0 });
  expect(readColour({ saturation: 1 })).toBeUndefined();
  expect(readColour('red')).toBeUndefined();
  expect(
    readColour({ levels: { low: [0.3, 0, 0], high: [1, 1, 5] }, tint: 0 }),
  ).toStrictEqual({ levels: { low: [0.3, 0, 0], high: [1, 1, 1] } });
  expect(readColour({ levels: 'red', tint: 0.2 })).toStrictEqual({ tint: 0.2 });
});

test('the SVG filter shows the pixels the canvas writes', () => {
  const colour: ColourEdit = {
    levels: { low: [0.3, 0.1, 0], high: [1, 0.9, 0.8] },
    exposure: 0.5,
    contrast: 0.25,
    saturation: 1.2,
  };
  const numbers = colourMatrixValues(compile(colour)).split(/\s+/).map(Number);

  expect(numbers).toHaveLength(20);

  const pixel = [200, 100, 50];
  const written = correct(colour);
  for (let channel = 0; channel < 3; channel++) {
    let shown = (numbers[channel * 5 + 4] ?? 0) * 255;
    for (let column = 0; column < 3; column++) {
      shown += (numbers[channel * 5 + column] ?? 0) * (pixel[column] ?? 0);
    }
    const drawn = Math.min(255, Math.max(0, shown));

    expect(Math.abs(drawn - (written[channel] ?? 0))).toBeLessThan(1);
  }
});

function compile(colour: ColourEdit): ColourTransform {
  const transform = compileColour(colour);
  if (!transform) throw new Error('expected a transform');
  return transform;
}

function correct(colour: ColourEdit): number[] {
  const pixels = new Uint8ClampedArray([200, 100, 50, 255]);
  const transform = compileColour(colour);
  if (transform) applyColour(pixels, transform);
  return [...pixels];
}
