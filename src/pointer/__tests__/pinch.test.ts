import { expect, test } from 'vitest';

import { readPinch } from '../pinch.ts';

const first = { clientX: 10, clientY: 20 };
const second = { clientX: 40, clientY: 60 };

test('two fingers have a middle and a spread', () => {
  const pointers = new Map([
    [1, first],
    [2, second],
  ]);

  expect(readPinch(pointers)).toStrictEqual({ x: 25, y: 40, spread: 50 });
});

test('one finger, or three, is not a pinch', () => {
  expect(readPinch(new Map([[1, first]]))).toBeNull();
  expect(
    readPinch(
      new Map([
        [1, first],
        [2, second],
        [3, first],
      ]),
    ),
  ).toBeNull();
});
