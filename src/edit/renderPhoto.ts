import { applyColour, compileColour } from './colour.ts';
import type { PixelSize } from './geometry.ts';
import { WHOLE_FRAME, cropPixels, straightenedSize } from './geometry.ts';
import { orientationMatrix, uprightSize } from './orientation.ts';
import type { PhotoEdit } from './photoEdit.ts';
import { effectiveCrop } from './photoEdit.ts';

export interface RenderOptions {
  /**
   * False draws what is outside the crop too.
   * @default true
   */
  isCropped?: boolean;
  /**
   * How much smaller than the original to draw.
   * @default 1
   */
  scale?: number;
  /**
   * Whether a straightened photo without a crop keeps its empty corners.
   * @default false
   */
  keepCorners?: boolean;
  /**
   * False leaves the corners a straightening opens transparent, not black.
   * @default true
   */
  fillCorners?: boolean;
}

/**
 * Draws a retouched photo. The preview and the photo that is kept both come from
 * here.
 * @param canvas - Where to draw. It takes the size of the result.
 * @param image - The original.
 * @param size - The original in pixels.
 * @param edit - The retouch.
 * @param options - How to draw it.
 */
export function renderPhoto(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource,
  size: PixelSize,
  edit: PhotoEdit,
  options: RenderOptions = {},
): void {
  const { isCropped = true, scale = 1, keepCorners } = options;
  const { fillCorners = true } = options;
  const { orientation = 1, straighten = 0, colour } = edit;
  const width = size.width * scale;
  const height = size.height * scale;
  const upright = uprightSize({ width, height }, orientation);
  const straightened = straightenedSize(upright, straighten);
  // A canvas has whole pixels, whatever the scale.
  const frame = {
    width: Math.max(1, Math.round(straightened.width)),
    height: Math.max(1, Math.round(straightened.height)),
  };
  const box = cropPixels(
    frame,
    isCropped ? effectiveCrop(edit, size, keepCorners) : WHOLE_FRAME,
  );
  canvas.width = box.width;
  canvas.height = box.height;
  const transform = compileColour(colour);
  const context = canvas.getContext('2d', {
    willReadFrequently: transform !== null,
  });
  if (!context) throw new Error('this browser cannot draw the photo');

  // A JPEG has no transparency: the corners a straightening opens are black.
  if (fillCorners) context.fillRect(0, 0, box.width, box.height);
  context.imageSmoothingQuality = 'high';
  context.translate(frame.width / 2 - box.left, frame.height / 2 - box.top);
  context.rotate((straighten * Math.PI) / 180);
  context.transform(...orientationMatrix(orientation), 0, 0);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  if (!transform) return;
  const pixels = context.getImageData(0, 0, box.width, box.height);
  applyColour(pixels.data, transform);
  context.putImageData(pixels, 0, 0);
}
