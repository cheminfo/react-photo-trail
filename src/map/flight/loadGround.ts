import type { LatLng } from '../../geo/geo.ts';
import { metersToLatDegrees, metersToLngDegrees } from '../../geo/geo.ts';

import type { TileRange } from './elevationGrid.ts';
import {
  TILE_SIZE,
  latToPixel,
  lngToPixel,
  readElevationGrid,
  tileRange,
} from './elevationGrid.ts';

/** The ground's elevation, in metres, or null where it is not known. */
export type GroundSampler = (lat: number, lng: number) => number | null;

/**
 * Reads one elevation tile.
 * @returns Metres, one per pixel of a tile of 256 by 256; NaN where unknown.
 */
export type ElevationTileReader = (
  zoom: number,
  x: number,
  y: number,
  signal: AbortSignal,
) => Promise<ArrayLike<number>>;

/** Room around the track for a camera flying far behind the walker. */
const MARGIN_M = 3000;
/** The finest zoom read, ~25 m a pixel in the Alps: enough to clear a ridge. */
const MAX_ZOOM = 12;
const MIN_ZOOM = 8;
/** At most this many tiles: a long tour is read at a coarser zoom. */
const MAX_TILES = 20;

/**
 * Loads the ground around a track from the same elevation tiles the 3D view
 * is drawn on, so the camera's course can be planned clear of the relief
 * before the flight, rather than corrected as the tiles show up.
 * @param points - The track.
 * @param readTile - Reads the tiles, such as `terrariumReader`.
 * @param signal - Aborts the loading.
 * @returns The ground there.
 */
export async function loadGround(
  points: readonly LatLng[],
  readTile: ElevationTileReader,
  signal: AbortSignal,
): Promise<GroundSampler> {
  const range = pickRange(points);
  const elevations = await readElevationGrid(range, readTile, signal);
  const { zoom, columns, rows, x: column0, y: row0 } = range;
  const width = columns * TILE_SIZE;
  const height = rows * TILE_SIZE;
  // The first pixel's centre, on the whole map.
  const originX = column0 * TILE_SIZE + 0.5;
  const originY = row0 * TILE_SIZE + 0.5;
  return (lat, lng) => {
    const x = lngToPixel(lng, zoom) - originX;
    const y = latToPixel(lat, zoom) - originY;
    if (x < 0 || y < 0 || x > width - 1 || y > height - 1) return null;
    const column = Math.min(width - 2, Math.floor(x));
    const row = Math.min(height - 2, Math.floor(y));
    const at = row * width + column;
    const top = mix(elevations, at, x - column);
    const bottom = mix(elevations, at + width, x - column);
    const metres = top + (y - row) * (bottom - top);
    return Number.isNaN(metres) ? null : metres;
  };
}

// Between a pixel and the next one.
function mix(elevations: Float32Array, at: number, share: number): number {
  const from = elevations[at] ?? Number.NaN;
  return from + share * ((elevations[at + 1] ?? Number.NaN) - from);
}

// The tiles around the track, at the finest zoom that needs few of them.
function pickRange(points: readonly LatLng[]): TileRange {
  let south = 90;
  let north = -90;
  let west = Infinity;
  let east = -Infinity;
  for (const { lat, lng } of points) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }
  const furthest = Math.max(Math.abs(south), Math.abs(north));
  const latMargin = metersToLatDegrees(MARGIN_M);
  const lngMargin = metersToLngDegrees(MARGIN_M, furthest);
  const bounds = {
    south: Math.max(-85, south - latMargin),
    north: Math.min(85, north + latMargin),
    west: west - lngMargin,
    east: east + lngMargin,
  };
  let zoom = MAX_ZOOM;
  let range = tileRange(bounds, zoom);
  while (zoom > MIN_ZOOM && range.columns * range.rows > MAX_TILES) {
    zoom--;
    range = tileRange(bounds, zoom);
  }
  return range;
}
