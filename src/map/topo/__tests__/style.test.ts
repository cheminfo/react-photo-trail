import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { expect, test } from 'vitest';

import type { TopoTheme } from '../palette.ts';
import { TOPO_BW_THEME, TOPO_COLOR_THEME } from '../palette.ts';
import { buildWorldTopoStyle } from '../style.ts';
import { CONTOUR_THRESHOLDS } from '../terrainConfig.ts';

function styleOf(theme: TopoTheme) {
  return buildWorldTopoStyle({
    theme,
    demTilesUrl: 'dem-shared://{z}/{x}/{y}',
    contourTilesUrl: 'dem-contour://{z}/{x}/{y}?thresholds=11*100*500',
  });
}

const style = styleOf(TOPO_COLOR_THEME);
const blackWhite = styleOf(TOPO_BW_THEME);

/** OpenMapTiles layers served by the OpenFreeMap planet tiles. */
const OMT_LAYERS = new Set([
  'aerodrome_label',
  'aeroway',
  'boundary',
  'building',
  'housenumber',
  'landcover',
  'landuse',
  'mountain_peak',
  'park',
  'place',
  'poi',
  'transportation',
  'transportation_name',
  'water',
  'water_name',
  'waterway',
]);

/** Fontstacks the OpenFreeMap glyph server actually serves. */
const AVAILABLE_FONTS = new Set([
  'Noto Sans Regular',
  'Noto Sans Bold',
  'Noto Sans Italic',
]);

test('both themes pass the MapLibre style-spec validation', () => {
  expect(validateStyleMin(style)).toStrictEqual([]);
  expect(validateStyleMin(blackWhite)).toStrictEqual([]);
});

test('the themes differ only by their colors', () => {
  expect(style.name).toBe('World Topo');
  expect(blackWhite.name).toBe('World Topo B&W');
  expect(blackWhite.sources).toStrictEqual(style.sources);
  expect(blackWhite.layers.map((layer) => layer.id)).toStrictEqual(
    style.layers.map((layer) => layer.id),
  );
});

test('the black & white theme paints no color at all', () => {
  const colors = new Set<string>();
  collectStrings(blackWhite.layers, colors, isColor);

  expect(colors.size).toBeGreaterThan(20);

  for (const color of colors) {
    const [red, green, blue] = channelsOf(color);

    expect(green).toBe(red);
    expect(blue).toBe(red);
  }
});

test('every layer points at a declared source', () => {
  const declared = new Set(Object.keys(style.sources));

  expect(declared).toStrictEqual(
    new Set(['openmaptiles', 'terrain', 'contours']),
  );

  for (const layer of style.layers) {
    if (layer.type === 'background') continue;

    expect(declared).toContain(layer.source);
  }
});

test('layer ids are unique', () => {
  const ids = style.layers.map((layer) => layer.id);

  expect(new Set(ids).size).toBe(ids.length);
});

test('vector layers only read source-layers of the OpenMapTiles schema', () => {
  for (const layer of style.layers) {
    if (layer.type === 'background' || layer.source !== 'openmaptiles') {
      continue;
    }

    expect(OMT_LAYERS).toContain(layer['source-layer']);
  }
});

test('labels only use fonts the glyph server provides', () => {
  const used = new Set<string>();
  collectStrings(style.layers, used, (_value, key) => key === 'text-font');

  expect(used.size).toBe(3);

  for (const font of used) {
    expect(AVAILABLE_FONTS).toContain(font);
  }
});

test('relief and contours are drawn under the water and over the ground', () => {
  const order = style.layers.map((layer) => layer.id);

  expect(order.indexOf('landcover')).toBeLessThan(order.indexOf('hillshade'));
  expect(order.indexOf('hillshade')).toBeLessThan(
    order.indexOf('contour_minor'),
  );
  expect(order.indexOf('contour_major')).toBeLessThan(order.indexOf('water'));
  expect(order.indexOf('road_fill')).toBeLessThan(
    order.indexOf('peak_label_major'),
  );
  expect(order.at(-1)).toBe('place_country');
});

test('the hillshade reads the terrarium tiles at the contour zoom', () => {
  const terrain = style.sources.terrain;

  expect(terrain).toStrictEqual({
    type: 'raster-dem',
    tiles: ['dem-shared://{z}/{x}/{y}'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 12,
    attribution:
      'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen (AWS)</a>',
  });
});

test('the black & white relief is shaded more gently', () => {
  expect(TOPO_BW_THEME.hillshadeStrength).toBeLessThan(
    TOPO_COLOR_THEME.hillshadeStrength,
  );

  const strength = TOPO_BW_THEME.hillshadeStrength;

  expect(exaggerationOf(style)).toStrictEqual([
    'interpolate',
    ['linear'],
    ['zoom'],
    6,
    0.45,
    12,
    0.3,
    15,
    0.2,
  ]);
  expect(exaggerationOf(blackWhite)).toStrictEqual([
    'interpolate',
    ['linear'],
    ['zoom'],
    6,
    0.45 * strength,
    12,
    0.3 * strength,
    15,
    0.2 * strength,
  ]);
});

test('every major contour line is a multiple of its minor spacing', () => {
  expect(Object.keys(CONTOUR_THRESHOLDS)).toStrictEqual(['10', '11', '13']);

  for (const [minor, major] of Object.values(CONTOUR_THRESHOLDS)) {
    expect(major % minor).toBe(0);
    expect(major / minor).toBe(5);
  }
});

function exaggerationOf(spec: typeof style): unknown[] {
  const hillshade = spec.layers.find((layer) => layer.id === 'hillshade');
  if (hillshade?.type !== 'hillshade') throw new Error('no hillshade layer');
  return hillshade.paint?.['hillshade-exaggeration'] as unknown[];
}

function isColor(value: string): boolean {
  return value.startsWith('rgb');
}

/**
 * Every string reached under a key the predicate accepts.
 * @param value - Where to look.
 * @param into - Where the strings are added.
 * @param accept - Tells which strings to keep.
 * @param key - The key `value` was found under.
 */
function collectStrings(
  value: unknown,
  into: Set<string>,
  accept: (value: string, key: string) => boolean,
  key = '',
): void {
  if (typeof value === 'string') {
    if (accept(value, key)) into.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, into, accept, key);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  for (const [childKey, child] of Object.entries(value)) {
    collectStrings(child, into, accept, childKey);
  }
}

function channelsOf(color: string): number[] {
  const channels = /rgba?\((?<values>[^)]*)\)/u
    .exec(color)
    ?.groups?.values?.split(',');
  if (!channels) throw new Error(`not an rgb color: ${color}`);
  return channels.slice(0, 3).map(Number);
}
