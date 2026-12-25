import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import {
  ElevationTileError,
  ElevationTiles,
  isElevationTile,
} from '../ElevationTiles.ts';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'elevation-tiles-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true });
});

function source(status: number, body = 'tile') {
  return vi.fn<typeof fetch>(async () => new Response(body, { status }));
}

test('a tile is fetched once, then read from the disk', async () => {
  const fetch = source(200);
  const tiles = new ElevationTiles({ directory, fetch });
  const body = Buffer.from('tile');

  await expect(
    Promise.all([tiles.get(9, 266, 180), tiles.get(9, 266, 180)]),
  ).resolves.toStrictEqual([
    { body, isCached: false },
    { body, isCached: false },
  ]);
  await expect(tiles.get(9, 266, 180)).resolves.toStrictEqual({
    body,
    isCached: true,
  });
  await expect(
    readFile(join(directory, '9/266/180.png'), 'utf8'),
  ).resolves.toBe('tile');
  expect(fetch.mock.calls.map(([url]) => url)).toStrictEqual([
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/266/180.png',
  ]);
});

test('a tile that does not exist is null, and an ill source an error', async () => {
  const missing = new ElevationTiles({ directory, fetch: source(404) });
  const empty = new ElevationTiles({ directory, fetch: source(200, '') });
  const ill = new ElevationTiles({ directory, fetch: source(500) });

  await expect(missing.get(3, 1, 1)).resolves.toBeNull();
  await expect(empty.get(3, 1, 1)).resolves.toBeNull();
  await expect(ill.get(3, 1, 1)).rejects.toThrow(new ElevationTileError(500));
});

test('past the limit, tiles are served and not kept', async () => {
  const fetch = source(200);
  const tiles = new ElevationTiles({ directory, fetch, maxKept: 1 });
  await tiles.get(3, 1, 1);

  await expect(tiles.get(3, 1, 2)).resolves.toStrictEqual({
    body: Buffer.from('tile'),
    isCached: false,
  });
  await expect(readdir(join(directory, '3/1'))).resolves.toStrictEqual([
    '1.png',
  ]);
});

test('a tile outside the world is never asked for', async () => {
  const fetch = source(200);
  const tiles = new ElevationTiles({ directory, fetch, maxZoom: 12 });

  await expect(tiles.get(13, 0, 0)).resolves.toBeNull();
  await expect(tiles.get(1, 2, 0)).resolves.toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  expect(isElevationTile(15, 32_767, 0)).toBe(true);
  expect(isElevationTile(16, 0, 0)).toBe(false);
  expect(isElevationTile(1.5, 0, 0)).toBe(false);
  expect(isElevationTile(3, -1, 0)).toBe(false);
});
