/** A crop, as fractions of the straightened picture, from its top left. */
export interface CropRectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelSize {
  width: number;
  height: number;
}

export interface PixelBox extends PixelSize {
  left: number;
  top: number;
}

export const WHOLE_FRAME: Readonly<CropRectangle> = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

/** Beyond this it is a rotation, not a straightening. */
export const MAX_STRAIGHTEN_DEGREES = 15;

/**
 * Measures the box that holds a straightened picture. It rounds as sharp does.
 * @param size - The upright picture.
 * @param degrees - The angle.
 * @returns The size of the box, in whole pixels.
 */
export function straightenedSize(size: PixelSize, degrees: number): PixelSize {
  const { width, height } = size;
  if (!degrees) return { width, height };
  const { cosine, sine } = absoluteAngle(degrees);
  return {
    width: Math.round(width * cosine + height * sine),
    height: Math.round(width * sine + height * cosine),
  };
}

/**
 * Expresses a crop in pixels.
 * @param frame - The straightened picture.
 * @param crop - The crop, as fractions of it.
 * @returns A box of at least one pixel, inside the picture.
 */
export function cropPixels(frame: PixelSize, crop: CropRectangle): PixelBox {
  const left = clamp(Math.round(crop.x * frame.width), 0, frame.width - 1);
  const top = clamp(Math.round(crop.y * frame.height), 0, frame.height - 1);
  const width = Math.round(crop.width * frame.width);
  const height = Math.round(crop.height * frame.height);
  return {
    left,
    top,
    width: clamp(width, 1, frame.width - left),
    height: clamp(height, 1, frame.height - top),
  };
}

/**
 * Finds the largest crop of a straightened picture without empty corners, in
 * the proportions of the picture.
 * @param size - The upright picture.
 * @param degrees - The angle.
 * @returns The crop, centred.
 */
export function fullCrop(size: PixelSize, degrees: number): CropRectangle {
  if (!degrees) return { ...WHOLE_FRAME };
  const { cosine, sine } = absoluteAngle(degrees);
  const frame = straightenedSize(size, degrees);
  const scale = Math.min(
    size.width / (size.width * cosine + size.height * sine),
    size.height / (size.width * sine + size.height * cosine),
  );
  const width = (size.width * scale) / frame.width;
  const height = (size.height * scale) / frame.height;
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}

/**
 * Compares two crops.
 * @param first - A crop.
 * @param second - Another one.
 * @returns True when no pixel separates them.
 */
export function isSameCrop(
  first: CropRectangle,
  second: CropRectangle,
): boolean {
  return (
    Math.abs(first.x - second.x) < 1e-4 &&
    Math.abs(first.y - second.y) < 1e-4 &&
    Math.abs(first.width - second.width) < 1e-4 &&
    Math.abs(first.height - second.height) < 1e-4
  );
}

function absoluteAngle(degrees: number) {
  const radians = (degrees * Math.PI) / 180;
  return {
    cosine: Math.abs(Math.cos(radians)),
    sine: Math.abs(Math.sin(radians)),
  };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
