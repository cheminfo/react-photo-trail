import type {
  Map as MapInstance,
  RasterDEMSourceSpecification,
  SkySpecification,
} from 'maplibre-gl';

import { DEM_ATTRIBUTION, DEM_MAX_ZOOM } from '../topo/terrainConfig.ts';

/** Elevation tiles given as a `{z}/{x}/{y}` template. */
export interface TerrainDemTiles {
  kind: 'tiles';
  /** Tile template; a path starting with `/` is served by this site. */
  tiles: string;
  encoding: 'terrarium' | 'mapbox';
  tileSize: number;
  maxzoom: number;
  attribution?: string;
}

/** Elevation tiles described by a TileJSON document. */
export interface TerrainDemTileJson {
  kind: 'tilejson';
  /** TileJSON address; a path starting with `/` is served by this site. */
  url: string;
  encoding: 'terrarium' | 'mapbox';
}

export type TerrainDemConfig = TerrainDemTiles | TerrainDemTileJson;

/**
 * Builds the `raster-dem` source the terrain is set on. Site-relative
 * addresses are made absolute, since MapLibre fetches tiles from a worker.
 * @param config - The DEM config.
 * @param origin - The page origin, e.g. `https://example.org`.
 * @returns The source specification.
 */
export function terrainSourceSpecification(
  config: TerrainDemConfig,
  origin: string,
): RasterDEMSourceSpecification {
  if (config.kind === 'tilejson') {
    return {
      type: 'raster-dem',
      url: absoluteUrl(config.url, origin),
      encoding: config.encoding,
    };
  }
  const source: RasterDEMSourceSpecification = {
    type: 'raster-dem',
    tiles: [absoluteUrl(config.tiles, origin)],
    encoding: config.encoding,
    tileSize: config.tileSize,
    maxzoom: config.maxzoom,
  };
  if (config.attribution) source.attribution = config.attribution;
  return source;
}

/** Sky and horizon behind a tilted map, so the distance is not a void. */
export const TERRAIN_SKY: SkySpecification = {
  'sky-color': '#9cc3e8',
  'horizon-color': '#e6eef5',
  'fog-color': '#f2f5f7',
  'sky-horizon-blend': 0.6,
  'horizon-fog-blend': 0.6,
  'fog-ground-blend': 0.85,
  'atmosphere-blend': 0,
};

/**
 * The terrarium tiles of the Mapzen set, at the address a site serves them.
 * @param tiles - `{z}/{x}/{y}` template of the tiles.
 * @param attribution - Their credit.
 * @returns The configuration of the elevation model.
 */
export function terrariumDem(
  tiles: string,
  attribution = DEM_ATTRIBUTION,
): TerrainDemTiles {
  return {
    kind: 'tiles',
    tiles,
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: DEM_MAX_ZOOM,
    attribution,
  };
}

/**
 * Raises the relief of a map under a sky, or lays the map flat again. The
 * camera is left where it is.
 * @param map - A map that has the elevation source.
 * @param source - Id of that source.
 * @param exaggeration - How many times the relief is raised; null for a flat
 * map.
 */
export function setRelief(
  map: MapInstance,
  source: string,
  exaggeration: number | null,
): void {
  map.setTerrain(exaggeration === null ? null : { source, exaggeration });
  map.setSky(exaggeration === null ? {} : TERRAIN_SKY);
}

/**
 * Prefixes a site-relative path with the origin. `new URL()` is not used: it
 * would escape the `{z}` placeholders.
 * @param address - The address, absolute or not.
 * @param origin - What it is relative to.
 * @returns The absolute address.
 */
function absoluteUrl(address: string, origin: string): string {
  return address.startsWith('/') && !address.startsWith('//')
    ? `${origin}${address}`
    : address;
}
