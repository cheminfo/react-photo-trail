import type {
  DataDrivenPropertyValueSpecification,
  LayerSpecification,
} from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';
import { OMT_SOURCE } from './palette.ts';

function waterwayColor(
  colors: TopoPalette,
): DataDrivenPropertyValueSpecification<string> {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    10,
    colors.waterwayLow,
    16,
    colors.waterwayHigh,
  ];
}

const WATERWAY_WIDTH: DataDrivenPropertyValueSpecification<number> = [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  8,
  ['match', ['get', 'class'], ['river', 'canal'], 0.8, 0.3],
  18,
  ['match', ['get', 'class'], ['river', 'canal'], 6, 2.5],
];

/**
 * Ground cover, land use, water bodies and boundaries, drawn from the
 * OpenMapTiles schema.
 * @param colors - The theme's palette.
 * @returns The layers that sit below the relief and the roads.
 */
export function landLayers(colors: TopoPalette): LayerSpecification[] {
  return [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': colors.background },
    },
    {
      id: 'landcover',
      type: 'fill',
      source: OMT_SOURCE,
      'source-layer': 'landcover',
      paint: {
        'fill-color': [
          'match',
          ['get', 'class'],
          ['wood', 'forest'],
          colors.forest,
          ['ice'],
          colors.glacier,
          ['wetland'],
          colors.wetland,
          ['sand'],
          colors.sand,
          ['rock'],
          colors.rock,
          colors.land,
        ],
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 10, 1],
      },
    },
    {
      id: 'landcover_casing',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'landcover',
      minzoom: 12,
      filter: ['match', ['get', 'class'], ['wood', 'forest'], true, false],
      paint: {
        'line-color': colors.landCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 16, 1],
      },
    },
    {
      id: 'landuse',
      type: 'fill',
      source: OMT_SOURCE,
      'source-layer': 'landuse',
      minzoom: 7,
      paint: {
        'fill-color': [
          'match',
          ['get', 'class'],
          ['residential', 'suburb', 'quarter', 'neighbourhood'],
          colors.urban,
          ['pitch', 'playground', 'track'],
          colors.pitch,
          ['quarry', 'landfill'],
          colors.sand,
          colors.land,
        ],
        'fill-opacity': 0.7,
      },
    },
    {
      id: 'park',
      type: 'fill',
      source: OMT_SOURCE,
      'source-layer': 'park',
      minzoom: 8,
      paint: { 'fill-color': colors.park, 'fill-opacity': 0.12 },
    },
    {
      id: 'park_band',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'park',
      minzoom: 8,
      paint: {
        'line-color': colors.park,
        'line-opacity': 0.6,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 14, 4],
        'line-offset': ['interpolate', ['linear'], ['zoom'], 8, 1, 14, 3],
      },
    },
  ];
}

/**
 * Lakes, rivers and streams. Drawn above the relief so the shading never
 * tints the water, matching swisstopo's own layer order.
 * @param colors - The theme's palette.
 * @returns The water fill, shoreline and waterway layers.
 */
export function waterLayers(colors: TopoPalette): LayerSpecification[] {
  const waterway = waterwayColor(colors);
  return [
    {
      id: 'water',
      type: 'fill',
      source: OMT_SOURCE,
      'source-layer': 'water',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      paint: {
        'fill-antialias': true,
        'fill-color': [
          'interpolate',
          ['exponential', 1.5],
          ['zoom'],
          4,
          colors.waterLow,
          10,
          colors.waterHigh,
        ],
      },
    },
    {
      id: 'water_shoreline',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'water',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      paint: {
        'line-color': colors.waterOutline,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 16, 1.4],
      },
    },
    {
      id: 'waterway',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'waterway',
      minzoom: 8,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['!=', ['get', 'intermittent'], 1],
      ],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': waterway,
        'line-width': WATERWAY_WIDTH,
      },
    },
    {
      id: 'waterway_intermittent',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'waterway',
      minzoom: 10,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['==', ['get', 'intermittent'], 1],
      ],
      // line-dasharray takes no data-driven expression, so the dashed
      // intermittent streams need their own layer.
      paint: {
        'line-color': waterway,
        'line-width': WATERWAY_WIDTH,
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'boundary',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'boundary',
      filter: ['<=', ['get', 'admin_level'], 4],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': colors.boundary,
        'line-dasharray': [4, 1.5],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4,
          ['case', ['<=', ['get', 'admin_level'], 2], 1.2, 0.6],
          12,
          ['case', ['<=', ['get', 'admin_level'], 2], 3.5, 1.6],
        ],
      },
    },
  ];
}
