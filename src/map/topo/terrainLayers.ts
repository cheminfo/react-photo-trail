import type { LayerSpecification } from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';
import { CONTOUR_SOURCE, TERRAIN_SOURCE, TOPO_FONTS } from './palette.ts';

/**
 * Shaded relief and contour lines, both derived from the same terrain tiles.
 * @param colors - The theme's palette.
 * @param strength - Multiplies the hillshade exaggeration.
 * @returns The hillshade layer followed by the minor/major contour lines.
 */
export function terrainLayers(
  colors: TopoPalette,
  strength: number,
): LayerSpecification[] {
  return [
    {
      id: 'hillshade',
      type: 'hillshade',
      source: TERRAIN_SOURCE,
      paint: {
        'hillshade-shadow-color': colors.hillshade,
        'hillshade-highlight-color': 'rgba(255, 255, 255, 0)',
        'hillshade-accent-color': 'rgba(0, 0, 0, 0)',
        'hillshade-illumination-direction': 315,
        'hillshade-illumination-anchor': 'map',
        'hillshade-exaggeration': [
          'interpolate',
          ['linear'],
          ['zoom'],
          6,
          0.45 * strength,
          12,
          0.3 * strength,
          15,
          0.2 * strength,
        ],
      },
    },
    {
      id: 'contour_minor',
      type: 'line',
      source: CONTOUR_SOURCE,
      'source-layer': 'contours',
      filter: ['!=', ['get', 'level'], 1],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': colors.contour,
        'line-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          11,
          0.35,
          13,
          0.5,
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 16, 0.9],
      },
    },
    {
      id: 'contour_major',
      type: 'line',
      source: CONTOUR_SOURCE,
      'source-layer': 'contours',
      filter: ['==', ['get', 'level'], 1],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': colors.contour,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 13, 0.7],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.9, 16, 1.5],
      },
    },
  ];
}

/**
 * Elevation numbers written along the major contour lines.
 * @param colors - The theme's palette.
 * @returns The single contour label layer, to be placed with the other labels.
 */
export function contourLabelLayer(colors: TopoPalette): LayerSpecification {
  return {
    id: 'contour_label',
    type: 'symbol',
    source: CONTOUR_SOURCE,
    'source-layer': 'contours',
    minzoom: 12,
    filter: ['==', ['get', 'level'], 1],
    layout: {
      'symbol-placement': 'line',
      'text-field': ['to-string', ['get', 'ele']],
      'text-font': [...TOPO_FONTS.regular],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 9, 16, 11],
      'text-max-angle': 25,
      'text-padding': 6,
      'text-rotation-alignment': 'map',
      'text-pitch-alignment': 'viewport',
    },
    paint: {
      'text-color': colors.contour,
      'text-halo-color': colors.halo,
      'text-halo-width': 1.2,
    },
  };
}
