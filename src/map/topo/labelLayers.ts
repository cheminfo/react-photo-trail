import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';
import { OMT_SOURCE, TOPO_FONTS } from './palette.ts';
import { peakLayers } from './peakLayers.ts';

const NAME_FIELD: ExpressionSpecification = [
  'coalesce',
  ['get', 'name:latin'],
  ['get', 'name'],
];

/**
 * Place names, summits with their elevation, water and road labels.
 * @param colors - The theme's palette.
 * @returns The symbol layers, drawn on top of everything else.
 */
export function labelLayers(colors: TopoPalette): LayerSpecification[] {
  return [
    {
      id: 'road_label',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'transportation_name',
      minzoom: 13,
      layout: {
        'symbol-placement': 'line',
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.regular],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 9, 18, 12],
        'text-max-angle': 30,
        'text-rotation-alignment': 'map',
      },
      paint: {
        'text-color': colors.pedestrian,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'waterway_label',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'waterway',
      minzoom: 12,
      layout: {
        'symbol-placement': 'line',
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.italic],
        'text-size': ['interpolate', ['linear'], ['zoom'], 12, 9, 18, 12],
        'text-max-angle': 30,
        'text-rotation-alignment': 'map',
      },
      paint: {
        'text-color': colors.textWater,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'water_label',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'water_name',
      minzoom: 7,
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.italic],
        'text-size': ['interpolate', ['linear'], ['zoom'], 7, 10, 14, 14],
        'text-max-width': 6,
      },
      paint: {
        'text-color': colors.textWater,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'park_label',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'park',
      minzoom: 9,
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.italic],
        'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 14, 13],
        'text-max-width': 8,
      },
      paint: {
        'text-color': colors.textPark,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.2,
      },
    },
    ...peakLayers(colors),
    {
      id: 'place_village',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'place',
      minzoom: 11,
      filter: [
        'match',
        ['get', 'class'],
        ['village', 'hamlet', 'suburb', 'neighbourhood', 'isolated_dwelling'],
        true,
        false,
      ],
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.regular],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 16, 14],
        'text-max-width': 8,
      },
      paint: {
        'text-color': colors.text,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'place_town',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'place',
      minzoom: 8,
      filter: ['==', ['get', 'class'], 'town'],
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.regular],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 15, 16],
        'text-max-width': 8,
      },
      paint: {
        'text-color': colors.text,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'place_city',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'place',
      minzoom: 4,
      maxzoom: 15,
      filter: ['==', ['get', 'class'], 'city'],
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.bold],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 12, 18],
        'text-max-width': 8,
      },
      paint: {
        'text-color': colors.text,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.6,
      },
    },
    {
      id: 'place_country',
      type: 'symbol',
      source: OMT_SOURCE,
      'source-layer': 'place',
      maxzoom: 9,
      filter: ['==', ['get', 'class'], 'country'],
      layout: {
        'text-field': NAME_FIELD,
        'text-font': [...TOPO_FONTS.bold],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 8, 18],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.15,
        'text-max-width': 8,
      },
      paint: {
        'text-color': colors.pedestrian,
        'text-halo-color': colors.halo,
        'text-halo-width': 1.6,
      },
    },
  ];
}
