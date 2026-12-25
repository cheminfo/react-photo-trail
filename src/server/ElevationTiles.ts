import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const ELEVATION_TILES_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

/** The deepest tiles the source publishes. */
export const ELEVATION_MAX_ZOOM = 15;

const TIMEOUT_MS = 15_000;

export interface ElevationTilesOptions {
  /** Where the tiles are kept, as `z/x/y.png`. */
  directory: string;
  /**
   * Deeper tiles are not served.
   * @default 15
   */
  maxZoom?: number;
  /**
   * How many tiles are kept. Past it they are still served. 50 000 tiles take
   * about 5 GB.
   * @default Infinity
   */
  maxKept?: number;
  /** @default The global `fetch` */
  fetch?: typeof fetch;
}

export interface ElevationTile {
  /** A PNG, in the terrarium encoding. */
  body: Buffer;
  /** Whether it was read from the disk. */
  isCached: boolean;
}

/** The source answered something else than a tile, or than no tile. */
export class ElevationTileError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`the elevation tiles answered ${status}`);
    this.name = 'ElevationTileError';
    this.status = status;
  }
}

/**
 * The elevation of the world, as terrarium PNG tiles. The public bucket they
 * come from is slow and sends no CORS header, so a page cannot read it: each
 * tile is fetched once and kept on disk.
 */
export class ElevationTiles {
  readonly #options: ElevationTilesOptions;
  readonly #pending = new Map<string, Promise<Buffer | null>>();
  #kept: Promise<number> | undefined;

  constructor(options: ElevationTilesOptions) {
    this.#options = options;
  }

  async #downloadOnce(key: string): Promise<Buffer | null> {
    try {
      return await this.#download(key);
    } finally {
      this.#pending.delete(key);
    }
  }

  async #download(key: string): Promise<Buffer | null> {
    const { fetch = globalThis.fetch } = this.#options;
    const response = await fetch(`${ELEVATION_TILES_URL}/${key}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) throw new ElevationTileError(response.status);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length === 0) return null;
    try {
      await this.#keep(key, body);
    } catch {
      // A full or read-only disk must not take the relief away.
    }
    return body;
  }

  async #keep(key: string, body: Buffer): Promise<void> {
    const { directory, maxKept = Infinity } = this.#options;
    if (maxKept !== Infinity) {
      this.#kept ??= countTiles(directory);
      const kept = await this.#kept;
      if (kept >= maxKept) return;
      this.#kept = Promise.resolve(kept + 1);
    }
    const path = join(directory, key);
    // Another process may be writing the same tile.
    const temporary = `${path}.${process.pid}.tmp`;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(temporary, body);
    await rename(temporary, path);
  }

  /**
   * Reads one tile, from the disk when it is there.
   * @param z - Its zoom.
   * @param x - Its column.
   * @param y - Its row.
   * @returns The tile, or null when there is no such tile.
   * @throws {ElevationTileError} When the source is not well.
   */
  async get(z: number, x: number, y: number): Promise<ElevationTile | null> {
    const { directory, maxZoom } = this.#options;
    if (!isElevationTile(z, x, y, maxZoom)) return null;
    const key = `${z}/${x}/${y}.png`;
    try {
      return { body: await readFile(join(directory, key)), isCached: true };
    } catch {
      let pending = this.#pending.get(key);
      if (!pending) {
        pending = this.#downloadOnce(key);
        this.#pending.set(key, pending);
      }
      const body = await pending;
      return body && { body, isCached: false };
    }
  }
}

/**
 * Tells whether a tile can exist.
 * @param z - Its zoom.
 * @param x - Its column.
 * @param y - Its row.
 * @param maxZoom - The deepest zoom.
 * @returns False for what is not a whole number, or is outside the world.
 */
export function isElevationTile(
  z: number,
  x: number,
  y: number,
  maxZoom: number = ELEVATION_MAX_ZOOM,
): boolean {
  if (!Number.isInteger(z) || z < 0 || z > maxZoom) return false;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  const count = 2 ** z;
  return x >= 0 && x < count && y >= 0 && y < count;
}

async function countTiles(directory: string): Promise<number> {
  try {
    const files = await readdir(directory, { recursive: true });
    return files.filter((file) => file.endsWith('.png')).length;
  } catch {
    return 0;
  }
}
