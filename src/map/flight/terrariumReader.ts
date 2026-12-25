import { TILE_SIZE } from './elevationGrid.ts';
import type { ElevationTileReader } from './loadGround.ts';

/**
 * Reads terrarium elevation tiles in the browser.
 * @param template - Their `{z}/{x}/{y}` address.
 * @returns What reads one of them. A tile that is missing is unknown ground.
 */
export function terrariumReader(template: string): ElevationTileReader {
  return async (zoom, x, y, signal) => {
    const address = template
      .replace('{z}', String(zoom))
      .replace('{x}', String(x))
      .replace('{y}', String(y));
    const response = await fetch(address, { signal });
    if (!response.ok) return [];
    // The colours are numbers here: nothing may correct or blend them.
    const bitmap = await globalThis.createImageBitmap(await response.blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
    const canvas = new OffscreenCanvas(TILE_SIZE, TILE_SIZE);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return [];
    context.drawImage(bitmap, 0, 0, TILE_SIZE, TILE_SIZE);
    bitmap.close();
    return decodeTerrarium(
      context.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data,
    );
  };
}

/**
 * Decodes the terrarium encoding: `red × 256 + green + blue / 256 − 32768`.
 * @param pixels - RGBA pixels.
 * @returns Metres, one per pixel.
 */
export function decodeTerrarium(pixels: ArrayLike<number>): Float32Array {
  const metres = new Float32Array(pixels.length / 4);
  for (let index = 0; index < metres.length; index++) {
    const offset = index * 4;
    metres[index] =
      (pixels[offset] ?? 0) * 256 +
      (pixels[offset + 1] ?? 0) +
      (pixels[offset + 2] ?? 0) / 256 -
      32_768;
  }
  return metres;
}
