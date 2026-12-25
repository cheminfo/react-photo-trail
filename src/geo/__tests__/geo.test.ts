import { expect, test } from 'vitest';

import type { LatLng } from '../geo.ts';
import {
  METERS_PER_DEGREE_LAT,
  bearing,
  metersToLatDegrees,
  metersToLngDegrees,
  splitPolylineTail,
} from '../geo.ts';
import { computeCumulativeDistance } from '../track.ts';

// Three collinear points along the equator: two ~111 m segments.
const LINE: LatLng[] = [
  { lat: 0, lng: 0 },
  { lat: 0, lng: 0.001 },
  { lat: 0, lng: 0.002 },
];

function length(points: readonly LatLng[]): number {
  return computeCumulativeDistance([points]).at(-1) ?? 0;
}

test('splitPolylineTail cuts a tail of the requested length from the end', () => {
  const total = length(LINE);
  const { head, tail } = splitPolylineTail(LINE, total / 2);

  expect(length(tail)).toBeCloseTo(total / 2, 3);
  expect(length(head)).toBeCloseTo(total / 2, 3);
  // The two parts share the split vertex, so they join seamlessly.
  expect(head.at(-1)).toStrictEqual(tail[0]);
  expect(tail[0]?.lng).toBeCloseTo(0.001, 6);
});

test('splitPolylineTail interpolates a split inside a segment', () => {
  const lastSegment = length(LINE.slice(1));
  const { head, tail } = splitPolylineTail(LINE, lastSegment / 2);

  expect(tail).toHaveLength(2);
  expect(length(tail)).toBeCloseTo(lastSegment / 2, 3);
  expect(tail[0]?.lng).toBeCloseTo(0.0015, 5);
  expect(head).toHaveLength(3);
});

test('splitPolylineTail returns the whole line as tail when longer than the line', () => {
  const { head, tail } = splitPolylineTail(LINE, 10_000);

  expect(head).toStrictEqual([]);
  expect(tail).toStrictEqual(LINE);
});

test('splitPolylineTail with a non-positive length keeps everything in head', () => {
  const { head, tail } = splitPolylineTail(LINE, 0);

  expect(tail).toStrictEqual([]);
  expect(head).toStrictEqual(LINE);
});

test('metersToLatDegrees inverts the metres-per-degree constant', () => {
  expect(METERS_PER_DEGREE_LAT).toBe(111_320);
  expect(metersToLatDegrees(METERS_PER_DEGREE_LAT)).toBe(1);
  expect(metersToLatDegrees(1000)).toBeCloseTo(0.008_983, 6);
});

test('metersToLngDegrees widens towards the poles', () => {
  // At the equator a longitude degree equals a latitude degree...
  expect(metersToLngDegrees(1000, 0)).toBeCloseTo(metersToLatDegrees(1000), 10);
  // ...and at 60° (cos = 0.5) the same distance spans twice the longitude.
  expect(metersToLngDegrees(1000, 60)).toBeCloseTo(
    2 * metersToLatDegrees(1000),
    10,
  );
});

test('bearing points at the four cardinal directions', () => {
  const origin = { lat: 0, lng: 0 };

  expect(bearing(origin, { lat: 1, lng: 0 })).toBeCloseTo(0, 10);
  expect(bearing(origin, { lat: 0, lng: 1 })).toBeCloseTo(90, 10);
  expect(bearing(origin, { lat: -1, lng: 0 })).toBeCloseTo(180, 10);
  expect(bearing(origin, { lat: 0, lng: -1 })).toBeCloseTo(270, 10);
});

test('bearing follows the great circle, not the rhumb line', () => {
  // Due east from 46° N starts slightly north of east over 10° of longitude.
  expect(bearing({ lat: 46, lng: 6 }, { lat: 46, lng: 16 })).toBeCloseTo(
    86.4,
    1,
  );
});
