import type { FilterSpecification, LayerSpecification } from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';
import { OMT_SOURCE, TOPO_FONTS } from './palette.ts';

/**
 * Summit dot plus the name over its elevation, as on the Swiss sheets. Minor
 * summits only appear from z13, otherwise an alpine view is nothing but labels.
 * @param colors - The theme's palette.
 * @returns The summit dot and the two label tiers.
 */
export function peakLayers(colors: TopoPalette): LayerSpecification[] {
  const isPeak: FilterSpecification = [
    'match',
    ['get', 'class'],
    ['peak', 'volcano'],
    true,
    false,
  ];
  const isMajor: FilterSpecification = [
    'all',
    isPeak,
    ['<=', ['get', 'rank'], 3],
  ];
  const isMinor: FilterSpecification = [
    'all',
    isPeak,
    ['>', ['get', 'rank'], 3],
  ];
  return [
    {
      id: 'peak_dot',
      type: 'circle',
      source: OMT_SOURCE,
      'source-layer': 'mountain_peak',
      minzoom: 9,
      filter: isPeak,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 15, 2.6],
        'circle-color': colors.text,
      },
    },
    peakLabelLayer(colors, 'peak_label_major', isMajor, 9),
    peakLabelLayer(colors, 'peak_label_minor', isMinor, 13),
  ];
}

function peakLabelLayer(
  colors: TopoPalette,
  id: string,
  filter: FilterSpecification,
  minzoom: number,
): LayerSpecification {
  return {
    id,
    type: 'symbol',
    source: OMT_SOURCE,
    'source-layer': 'mountain_peak',
    minzoom,
    filter,
    layout: {
      'text-field': [
        'format',
        ['coalesce', ['get', 'name:latin'], ['get', 'name'], ''],
        {},
        '\n',
        {},
        ['concat', ['to-string', ['get', 'ele']], ' m'],
        { 'font-scale': 0.85 },
      ],
      'text-font': [...TOPO_FONTS.regular],
      'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10, 15, 13],
      'text-anchor': 'top',
      'text-offset': [0, 0.5],
      'text-max-width': 9,
      'text-optional': true,
    },
    paint: {
      'text-color': colors.text,
      'text-halo-color': colors.halo,
      'text-halo-width': 1.4,
    },
  };
}
