import type {
  DataDrivenPropertyValueSpecification,
  ExpressionSpecification,
} from 'maplibre-gl';

import type { TopoPalette } from './palette.ts';

/** Road classes drawn with a casing and a fill, in the OpenMapTiles schema. */
export const DRIVEABLE = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'minor',
  'service',
  'busway',
];

/**
 * One width or color per road class.
 * @param main - Width of motorways and trunk roads.
 * @param primary - Width of primary roads.
 * @param secondary - Width of secondary roads.
 * @param minor - Width of minor roads.
 * @param service - Width of service roads.
 * @returns A `match` expression over the OpenMapTiles `class` field.
 */
function byClass(
  main: number,
  primary: number,
  secondary: number,
  minor: number,
  service: number,
): ExpressionSpecification {
  return [
    'match',
    ['get', 'class'],
    ['motorway', 'trunk'],
    main,
    ['primary'],
    primary,
    ['secondary', 'tertiary'],
    secondary,
    ['minor'],
    minor,
    service,
  ];
}

/**
 * A width that grows with the zoom, class by class.
 * @param z6 - Width at zoom 6.
 * @param z10 - Width at zoom 10.
 * @param z14 - Width at zoom 14.
 * @param z18 - Width at zoom 18.
 * @returns An `interpolate` expression over the zoom.
 */
function roadWidth(
  z6: ExpressionSpecification,
  z10: ExpressionSpecification,
  z14: ExpressionSpecification,
  z18: ExpressionSpecification,
): DataDrivenPropertyValueSpecification<number> {
  return [
    'interpolate',
    ['exponential', 1.6],
    ['zoom'],
    6,
    z6,
    10,
    z10,
    14,
    z14,
    18,
    z18,
  ];
}

/** Outer stroke of a road, wide enough for the fill to leave a border. */
export const CASING_WIDTH = roadWidth(
  byClass(1.8, 1.2, 0.8, 0.6, 0.4),
  byClass(4, 3, 2.2, 1.4, 1),
  byClass(9, 7, 5.5, 4, 3),
  byClass(28, 22, 17, 12, 8),
);

/** Inner stroke of a road, and the whole width of a tunnel. */
export const FILL_WIDTH = roadWidth(
  byClass(1, 0.6, 0.4, 0.3, 0.2),
  byClass(2.6, 1.8, 1.2, 0.8, 0.5),
  byClass(6.5, 5, 3.6, 2.4, 1.6),
  byClass(23, 18, 13, 9, 5.5),
);

/**
 * Gold casing for motorways and trunks, dark grey for everything else.
 * @param colors - The theme's palette.
 * @returns A zoom-interpolated color expression.
 */
export function casingColor(
  colors: TopoPalette,
): DataDrivenPropertyValueSpecification<string> {
  return [
    'interpolate',
    ['exponential', 1.7],
    ['zoom'],
    9,
    [
      'match',
      ['get', 'class'],
      ['motorway', 'trunk'],
      colors.mainCasingLow,
      colors.roadCasingLow,
    ],
    15,
    [
      'match',
      ['get', 'class'],
      ['motorway', 'trunk'],
      colors.mainCasingHigh,
      colors.roadCasingHigh,
    ],
  ];
}

/**
 * White fill, tinted on motorways and service roads.
 * @param colors - The theme's palette.
 * @returns A color expression keyed on the road class.
 */
export function fillColor(
  colors: TopoPalette,
): DataDrivenPropertyValueSpecification<string> {
  return [
    'match',
    ['get', 'class'],
    ['motorway', 'trunk'],
    colors.mainFillHigh,
    ['service'],
    colors.minorFill,
    colors.roadFill,
  ];
}
