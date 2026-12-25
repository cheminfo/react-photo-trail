import { expect, test } from 'vitest';

import { estimateHeight, justify, tileAspect } from '../layout.ts';

// Aspect ratios stand in for photos: the layout reads nothing else.
const aspect = (a: number): number => a;

test('an empty set lays out to no rows', () => {
  expect(justify([], aspect, 1000)).toStrictEqual([]);
});

test('a container with no width lays out to no rows', () => {
  expect(justify([1, 1, 1], aspect, 0)).toStrictEqual([]);
});

test('every full row fills the container width exactly', () => {
  // Twenty squares at 220px tall cannot fit one row of 1000px, so every row but
  // the last is a full one.
  const rows = justify(
    Array.from({ length: 20 }, () => 1),
    aspect,
    1000,
  );

  expect(rows.length).toBeGreaterThan(1);

  for (const row of rows.slice(0, -1)) {
    const widths = row.reduce((sum, box) => sum + box.width, 0);
    const gaps = 4 * (row.length - 1);

    // Exactly, not approximately: the rounding walks a running edge so the
    // integer widths always come back to the container. A drift of one pixel per
    // row is what makes a grid's right edge ragged.
    expect(widths + gaps).toBe(1000);
  }
});

test('the last row is never stretched past the target height', () => {
  // One wide picture alone on the final row would stretch to fill 1000px.
  const rows = justify([1, 1, 1, 1, 1, 8], aspect, 1000, { targetHeight: 220 });
  const last = rows.at(-1);

  expect(last).toBeDefined();
  expect(last?.[0]?.height).toBeLessThanOrEqual(220);
});

test('a single short row keeps each picture at its natural size', () => {
  const rows = justify([1.5], aspect, 1000, { targetHeight: 200 });

  expect(rows).toHaveLength(1);
  expect(rows[0]).toHaveLength(1);
  expect(rows[0]?.[0]?.height).toBe(200);
  // 1.5 * 200 = 300, not stretched out to the full 1000.
  expect(rows[0]?.[0]?.width).toBe(300);
});

test('every picture is placed exactly once, in order', () => {
  const items = Array.from({ length: 17 }, (_, i) => i);
  const rows = justify(items, () => 1.4, 900);

  expect(rows.flat().map((box) => box.item)).toStrictEqual(items);
});

test('rows keep a positive height for extreme shapes', () => {
  const rows = justify([20, 0.3, 20, 0.3], aspect, 800);

  for (const box of rows.flat()) {
    expect(box.height).toBeGreaterThan(0);
    expect(box.width).toBeGreaterThan(0);
  }
});

test('the last row fills the width when asked to', () => {
  const [row] = justify([1.5], aspect, 1000, { fillLastRow: true });

  expect(row).toStrictEqual([{ item: 1.5, width: 1000, height: 667 }]);
});

test('a panorama takes the shape a row can show', () => {
  expect([14, 1.5, 0.1].map(tileAspect)).toStrictEqual([4, 1.5, 0.3]);
});

test('the height to reserve counts the rows and the gaps', () => {
  expect(estimateHeight(0, 1000, 200, 4)).toBe(0);
  expect(estimateHeight(4, 1000, 200, 4)).toBe(200);
  expect(estimateHeight(5, 1000, 200, 4)).toBe(404);
});
