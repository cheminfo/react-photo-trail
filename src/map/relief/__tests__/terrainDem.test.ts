import { expect, test } from 'vitest';

import type { TerrainDemConfig } from '../terrainDem.ts';
import {
  TERRAIN_SKY,
  setRelief,
  terrainSourceSpecification,
  terrariumDem,
} from '../terrainDem.ts';
import { parseExaggeration } from '../terrainExaggeration.ts';

const ORIGIN = 'https://example.org';

test('terrarium tiles served by the site are credited and made absolute', () => {
  expect(
    terrainSourceSpecification(
      terrariumDem('/api/dem/{z}/{x}/{y}.png'),
      ORIGIN,
    ),
  ).toStrictEqual({
    type: 'raster-dem',
    tiles: ['https://example.org/api/dem/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 12,
    attribution:
      'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen (AWS)</a>',
  });
});

test('a TileJSON DEM is passed by address, with its encoding', () => {
  const swiss: TerrainDemConfig = {
    kind: 'tilejson',
    url: 'https://dem.example.org/swissalti3d.json',
    encoding: 'terrarium',
  };

  expect(terrainSourceSpecification(swiss, ORIGIN)).toStrictEqual({
    type: 'raster-dem',
    url: 'https://dem.example.org/swissalti3d.json',
    encoding: 'terrarium',
  });
});

test('a site-relative TileJSON gets the origin, a protocol-relative one does not', () => {
  const relative: TerrainDemConfig = {
    kind: 'tilejson',
    url: '/dem/tiles.json',
    encoding: 'mapbox',
  };

  expect(terrainSourceSpecification(relative, ORIGIN).url).toBe(
    'https://example.org/dem/tiles.json',
  );
  expect(
    terrainSourceSpecification(
      { ...relative, url: '//cdn.example.org/tiles.json' },
      ORIGIN,
    ).url,
  ).toBe('//cdn.example.org/tiles.json');
});

test('another tile server has no attribution key when none is given', () => {
  const other: TerrainDemConfig = {
    kind: 'tiles',
    tiles: 'https://tiles.example.org/{z}/{x}/{y}.png',
    encoding: 'terrarium',
    tileSize: 512,
    maxzoom: 15,
  };

  expect(terrainSourceSpecification(other, ORIGIN)).toStrictEqual({
    type: 'raster-dem',
    tiles: ['https://tiles.example.org/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 512,
    maxzoom: 15,
  });
});

test('parseExaggeration keeps an offered value and falls back to 1', () => {
  expect(parseExaggeration('1.5')).toBe(1.5);
  expect(parseExaggeration('2')).toBe(2);
  expect(parseExaggeration('3')).toBe(1);
  expect(parseExaggeration('abc')).toBe(1);
  expect(parseExaggeration(null)).toBe(1);
});

test('the relief comes with a sky, and both go when the map is flat', () => {
  const calls: unknown[] = [];
  const map = {
    setTerrain: (terrain: unknown) => calls.push(terrain),
    setSky: (sky: unknown) => calls.push(sky),
  } as unknown as Parameters<typeof setRelief>[0];

  setRelief(map, 'dem', 1.5);
  setRelief(map, 'dem', null);

  expect(calls).toStrictEqual([
    { source: 'dem', exaggeration: 1.5 },
    TERRAIN_SKY,
    null,
    {},
  ]);
});
