import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { toLocalInstant } from '../localInstant.ts';
import { roundPosition } from '../position.ts';
import { readPhotoOrigin } from '../readPhotoOrigin.ts';

test('a photo says where and when it was taken', async () => {
  const photo = readFileSync(join(import.meta.dirname, 'data/position.jpg'));

  await expect(readPhotoOrigin(photo)).resolves.toStrictEqual({
    position: { lat: 39.729, lon: 73.249 },
    at: '2027-07-20T17:42:10+06:00',
  });
});

test('a file without metadata says nothing', async () => {
  await expect(readPhotoOrigin(new Uint8Array(12))).resolves.toStrictEqual({
    position: null,
    at: null,
  });
});

test('an instant is written with the offset of the device', () => {
  const written = toLocalInstant(new Date('2027-06-14T10:42:30Z'));

  expect(written).toMatch(/^2027-06-1\dT\d\d:\d\d:00[+-]\d\d:\d\d$/);
  expect(Date.parse(written)).toBe(Date.parse('2027-06-14T10:42:00Z'));
});

test('a position is rounded to ten metres', () => {
  expect(roundPosition(39.728_96, 73.249_04)).toStrictEqual({
    lat: 39.729,
    lon: 73.249,
  });
});
