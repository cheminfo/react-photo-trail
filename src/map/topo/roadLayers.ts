import type { LayerSpecification } from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';
import { OMT_SOURCE } from './palette.ts';
import {
  CASING_WIDTH,
  DRIVEABLE,
  FILL_WIDTH,
  casingColor,
  fillColor,
} from './roadWidths.ts';

/**
 * Roads, tracks, hiking paths, rail and cable cars.
 * @param colors - The theme's palette.
 * @returns The layers drawn between the water and the buildings.
 */
export function roadLayers(colors: TopoPalette): LayerSpecification[] {
  return [
    {
      id: 'tunnel_road',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 11,
      filter: [
        'all',
        ['==', ['get', 'brunnel'], 'tunnel'],
        ['match', ['get', 'class'], DRIVEABLE, true, false],
      ],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': colors.roadCasingHigh,
        'line-width': FILL_WIDTH,
        'line-opacity': 0.5,
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'road_casing',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 5,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['match', ['get', 'class'], DRIVEABLE, true, false],
      ],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': casingColor(colors), 'line-width': CASING_WIDTH },
    },
    {
      id: 'road_fill',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 5,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['match', ['get', 'class'], DRIVEABLE, true, false],
      ],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': fillColor(colors), 'line-width': FILL_WIDTH },
    },
    {
      id: 'road_track',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['==', ['get', 'class'], 'track'],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': colors.pedestrian,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.7, 18, 2.6],
        'line-dasharray': [4, 1.5],
      },
    },
    {
      id: 'road_path',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 12,
      filter: [
        'all',
        ['==', ['get', 'class'], 'path'],
        ['!=', ['get', 'subclass'], 'steps'],
      ],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': colors.path,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 18, 2.2],
        'line-dasharray': [2.5, 1.5],
      },
    },
    {
      id: 'road_steps',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 14,
      filter: ['==', ['get', 'subclass'], 'steps'],
      paint: {
        'line-color': colors.path,
        'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.6, 18, 4],
        'line-dasharray': [0.4, 0.4],
      },
    },
    {
      id: 'road_ferry',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 9,
      filter: ['==', ['get', 'class'], 'ferry'],
      paint: {
        'line-color': colors.ferry,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 16, 2],
        'line-dasharray': [4, 3],
      },
    },
    {
      id: 'rail',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 8,
      filter: ['match', ['get', 'class'], ['rail', 'transit'], true, false],
      paint: {
        'line-color': colors.rail,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.7, 16, 2.2],
      },
    },
    {
      id: 'aerialway',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'transportation',
      minzoom: 11,
      filter: ['==', ['get', 'class'], 'aerialway'],
      paint: {
        'line-color': colors.aerialway,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 16, 1.2],
        'line-dasharray': [1, 3],
      },
    },
    {
      id: 'aeroway',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'aeroway',
      minzoom: 11,
      filter: ['match', ['get', 'class'], ['runway', 'taxiway'], true, false],
      paint: {
        'line-color': colors.roadCasingHigh,
        'line-opacity': 0.4,
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          11,
          ['match', ['get', 'class'], 'runway', 3, 1],
          16,
          ['match', ['get', 'class'], 'runway', 14, 5],
        ],
      },
    },
    {
      id: 'building',
      type: 'fill',
      source: OMT_SOURCE,
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        'fill-color': [
          'interpolate',
          ['linear'],
          ['zoom'],
          14,
          colors.building,
          17,
          colors.buildingHigh,
        ],
      },
    },
    {
      id: 'building_casing',
      type: 'line',
      source: OMT_SOURCE,
      'source-layer': 'building',
      minzoom: 15,
      paint: {
        'line-color': colors.buildingCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.3, 18, 0.8],
      },
    },
  ];
}
