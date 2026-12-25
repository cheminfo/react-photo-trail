import type { ElevationTileReader } from './loadGround.ts';

export const TILE_SIZE = 256;

/** A block of neighbouring map tiles. */
export interface TileRange {
  zoom: number;
  /** The first column; outside the world for a track over the antimeridian. */
  x: number;
  y: number;
  columns: number;
  rows: number;
}

/**
 * The tiles that cover a region.
 * @param bounds - The region, in degrees.
 * @param bounds.south - Its southern edge.
 * @param bounds.north - Its northern edge.
 * @param bounds.west - Its western edge.
 * @param bounds.east - Its eastern edge.
 * @param zoom - The zoom of the tiles.
 * @returns The tiles.
 */
export function tileRange(
  bounds: { south: number; north: number; west: number; east: number },
  zoom: number,
): TileRange {
  const x = Math.floor(lngToPixel(bounds.west, zoom) / TILE_SIZE);
  const y = Math.floor(latToPixel(bounds.north, zoom) / TILE_SIZE);
  const lastX = Math.floor(lngToPixel(bounds.east, zoom) / TILE_SIZE);
  const lastY = Math.floor(latToPixel(bounds.south, zoom) / TILE_SIZE);
  return { zoom, x, y, columns: lastX - x + 1, rows: lastY - y + 1 };
}

/**
 * Reads the elevation over a block of tiles.
 * @param range - The tiles.
 * @param readTile - Reads one of them.
 * @param signal - Aborts the reading.
 * @returns Metres, one per pixel, row by row; NaN where unknown.
 */
export async function readElevationGrid(
  range: TileRange,
  readTile: ElevationTileReader,
  signal: AbortSignal,
): Promise<Float32Array> {
  const { zoom, columns, rows } = range;
  const width = columns * TILE_SIZE;
  const grid = new Float32Array(width * rows * TILE_SIZE).fill(Number.NaN);
  const world = 2 ** zoom;

  async function readInto(column: number, row: number): Promise<void> {
    const y = range.y + row;
    if (y < 0 || y >= world) return;
    const x = (((range.x + column) % world) + world) % world;
    const tile = await readTile(zoom, x, y, signal);
    const start = row * TILE_SIZE * width + column * TILE_SIZE;
    for (let index = 0; index < tile.length; index++) {
      const line = Math.floor(index / TILE_SIZE);
      grid[start + line * width + (index % TILE_SIZE)] =
        tile[index] ?? Number.NaN;
    }
  }

  const readings: Array<Promise<void>> = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      readings.push(readInto(column, row));
    }
  }
  await Promise.all(readings);
  signal.throwIfAborted();
  return grid;
}

/**
 * Where a longitude is on the Web Mercator map.
 * @param lng - The longitude, in degrees.
 * @param zoom - The zoom of the map.
 * @returns Pixels from the antimeridian.
 */
export function lngToPixel(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * 2 ** zoom;
}

/**
 * Where a latitude is on the Web Mercator map.
 * @param lat - The latitude, in degrees.
 * @param zoom - The zoom of the map.
 * @returns Pixels from the top of the map.
 */
export function latToPixel(lat: number, zoom: number): number {
  const radians = (lat * Math.PI) / 180;
  const share = (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2;
  return share * TILE_SIZE * 2 ** zoom;
}
