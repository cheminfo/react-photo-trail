import { expect, test } from 'vitest';

import { isSameLevels, readLevels } from '../levels.ts';

test('stored levels are clamped, and their ends kept apart', () => {
  expect(
    readLevels({ low: [-1, 0.2, 0.9], high: [2, 0.3, 0.95] }),
  ).toStrictEqual({ low: [0, 0.2, 0.75], high: [1, 0.45, 1] });
});

test('levels that are unreadable or change nothing are dropped', () => {
  expect(readLevels({ low: [0, 0, 0], high: [1, 1, 1] })).toBeUndefined();
  expect(readLevels({ low: [0, 0], high: [1, 1, 1] })).toBeUndefined();
  expect(readLevels({ low: [0, 0, '1'], high: [1, 1, 1] })).toBeUndefined();
  expect(readLevels({ low: [0.1, 0, 0] })).toBeUndefined();
  expect(readLevels(null)).toBeUndefined();
  expect(readLevels(0.5)).toBeUndefined();
});

test('two levels are the same when every channel is, absent ones being neutral', () => {
  const levels = readLevels({ low: [0.1, 0, 0], high: [1, 1, 0.9] });

  expect(isSameLevels(levels, { low: [0.1, 0, 0], high: [1, 1, 0.9] })).toBe(
    true,
  );
  expect(isSameLevels(levels, { low: [0.1, 0, 0], high: [1, 1, 1] })).toBe(
    false,
  );
  expect(isSameLevels(levels)).toBe(false);
  expect(isSameLevels(undefined, { low: [0, 0, 0], high: [1, 1, 1] })).toBe(
    true,
  );
});
