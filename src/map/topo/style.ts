import type { StyleSpecification } from 'maplibre-gl';

import { labelLayers } from './labelLayers.ts';
import { landLayers, waterLayers } from './landLayers.ts';
import type { TopoTheme } from './palette.ts';
import { CONTOUR_SOURCE, OMT_SOURCE, TERRAIN_SOURCE } from './palette.ts';
import { roadLayers } from './roadLayers.ts';
import {
  CONTOUR_MAX_ZOOM,
  CONTOUR_MIN_ZOOM,
  DEM_ATTRIBUTION,
  DEM_MAX_ZOOM,
} from './terrainConfig.ts';
import { contourLabelLayer, terrainLayers } from './terrainLayers.ts';

/** Same planet source as the other OpenFreeMap layers, so tiles are shared. */
export const OFM_PLANET_URL = 'https://tiles.openfreemap.org/planet';
const OFM_GLYPHS =
  'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

export interface WorldTopoSources {
  /** `{z}/{x}/{y}` template of the terrarium-encoded DEM tiles. */
  demTilesUrl: string;
  /** `{z}/{x}/{y}` template of the client-side generated contour tiles. */
  contourTilesUrl: string;
  /** Palette and relief strength to paint with. */
  theme: TopoTheme;
  /**
   * Credit of the map data, for a source whose own TileJSON is not shown.
   * @default undefined
   */
  attribution?: string;
}

/**
 * Swisstopo-like topographic rendering of the OpenStreetMap planet: the
 * swisstopo cartography applied to OpenFreeMap vector tiles, with shaded relief
 * and contour lines computed in the browser from elevation tiles. Gives the
 * Swiss map's rendering everywhere, not only inside Switzerland.
 * @param sources - Tile URL templates, the theme to paint with and the credit.
 * @param sources.demTilesUrl - The elevation tiles.
 * @param sources.contourTilesUrl - The contour tiles.
 * @param sources.theme - The colours.
 * @param sources.attribution - Who to credit for the map.
 * @returns The complete MapLibre style.
 */
export function buildWorldTopoStyle({
  demTilesUrl,
  contourTilesUrl,
  theme,
  attribution,
}: WorldTopoSources): StyleSpecification {
  const { colors, hillshadeStrength } = theme;
  return {
    version: 8,
    name: theme.name,
    glyphs: OFM_GLYPHS,
    sources: {
      [OMT_SOURCE]: {
        type: 'vector',
        url: OFM_PLANET_URL,
        ...(attribution !== undefined && { attribution }),
      },
      [TERRAIN_SOURCE]: {
        type: 'raster-dem',
        tiles: [demTilesUrl],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: DEM_MAX_ZOOM,
        attribution: DEM_ATTRIBUTION,
      },
      [CONTOUR_SOURCE]: {
        type: 'vector',
        tiles: [contourTilesUrl],
        minzoom: CONTOUR_MIN_ZOOM,
        maxzoom: CONTOUR_MAX_ZOOM,
      },
    },
    layers: [
      ...landLayers(colors),
      ...terrainLayers(colors, hillshadeStrength),
      ...waterLayers(colors),
      ...roadLayers(colors),
      contourLabelLayer(colors),
      ...labelLayers(colors),
    ],
  };
}
