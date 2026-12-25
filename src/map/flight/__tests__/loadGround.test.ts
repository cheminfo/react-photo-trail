import { expect, test } from 'vitest';

import type { ElevationTileReader } from '../loadGround.ts';
import { loadGround } from '../loadGround.ts';
import { decodeTerrarium } from '../terrariumReader.ts';

const TRACK = [
  { lat: 46.5, lng: 7.9 },
  { lat: 46.52, lng: 7.95 },
];
const { signal } = new AbortController();

// The land rises 1 m per pixel to the east, over every tile.
const readSlope: ElevationTileReader = async (zoom, x) =>
  Float32Array.from(
    { length: 65_536 },
    (_, index) => (x - 2136) * 256 + (index % 256),
  );

test('the ground is read across the edges of the tiles', async () => {
  const ground = await loadGround(TRACK, readSlope, signal);

  for (const lng of [7.87, 7.9, 7.93, 7.98]) {
    const pixel = ((lng + 180) / 360) * 256 * 4096 - 0.5;

    expect(ground(46.51, lng)).toBeCloseTo(pixel - 2136 * 256, 2);
  }

  expect(ground(46.51, 8.5)).toBeNull();
});

test('a missing tile is unknown ground, not the sea', async () => {
  const ground = await loadGround(TRACK, async () => [], signal);

  expect(ground(46.51, 7.92)).toBeNull();
});

test('a long tour is read at a coarser zoom', async () => {
  const zooms = new Set<number>();
  let tiles = 0;
  const tour = [
    { lat: 46, lng: 6 },
    { lat: 47.5, lng: 9.5 },
  ];
  await loadGround(
    tour,
    async (zoom) => {
      zooms.add(zoom);
      tiles++;
      return [];
    },
    signal,
  );

  expect([...zooms]).toStrictEqual([8]);
  expect(tiles).toBeLessThanOrEqual(20);
});

test('the terrarium colours give metres', () => {
  const pixels = [128, 0, 0, 255, 145, 44, 128, 255, 127, 246, 0, 255];

  expect([...decodeTerrarium(pixels)]).toStrictEqual([0, 4396.5, -10]);
});
