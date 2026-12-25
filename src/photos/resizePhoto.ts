export interface ResizeOptions {
  /**
   * The longest side of the result, in pixels.
   * @default 2400
   */
  maxSide?: number;
  /**
   * From 0 to 1.
   * @default 0.85
   */
  quality?: number;
}

export interface ResizedPhoto {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Prepares a photo to be sent: small enough, upright, and without the metadata
 * of its file.
 * @param file - What the device gave.
 * @param options - How small.
 * @returns A JPEG and its size in pixels.
 * @throws {Error} When the browser cannot read this format.
 */
export async function resizePhoto(
  file: Blob,
  options: ResizeOptions = {},
): Promise<ResizedPhoto> {
  const { maxSide = 2400, quality } = options;
  const bitmap = await globalThis.createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { blob: await toJpeg(canvas, quality), width, height };
}

/**
 * Compresses a drawing.
 * @param canvas - The drawing.
 * @param quality - From 0 to 1.
 * @returns A JPEG.
 * @throws {Error} When the browser cannot write it.
 */
export async function toJpeg(
  canvas: HTMLCanvasElement,
  quality = 0.85,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
  if (!blob) throw new Error('this browser cannot write the photo');
  return blob;
}
