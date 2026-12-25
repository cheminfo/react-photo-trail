import { useDeferredValue, useMemo } from 'react';

import type { PixelSize } from '../edit/geometry.ts';
import { sampleSize } from '../edit/histogram.ts';
import type { PhotoEdit } from '../edit/photoEdit.ts';
import { editedSize } from '../edit/photoEdit.ts';
import { renderPhoto } from '../edit/renderPhoto.ts';

/**
 * Keeps a small copy of the photo as it is turned and cropped, before its
 * colours are corrected.
 * @param image - The photo, once loaded.
 * @param size - The photo as stored.
 * @param edit - The edit.
 * @param keepCorners - Whether a straightened photo without a crop keeps its
 * empty corners, which are transparent in the copy.
 * @returns The copy, or null when its pixels cannot be read.
 */
export function usePhotoSample(
  image: HTMLImageElement | null,
  size: PixelSize,
  edit: PhotoEdit,
  keepCorners: boolean,
): ImageData | null {
  const { width, height } = size;
  const { orientation, straighten, crop } = edit;
  const framing = useMemo(
    () => ({ orientation, straighten, crop }),
    [orientation, straighten, crop],
  );
  // The crop follows the pointer first, and is measured when there is time.
  const measured = useDeferredValue(framing);
  return useMemo(
    () =>
      image
        ? readSample(image, { width, height }, measured, keepCorners)
        : null,
    [image, width, height, measured, keepCorners],
  );
}

function readSample(
  image: HTMLImageElement,
  size: PixelSize,
  framing: PhotoEdit,
  keepCorners: boolean,
): ImageData | null {
  const canvas = document.createElement('canvas');
  const edited = editedSize(framing, size, keepCorners);
  const scale = sampleSize(edited).width / edited.width;
  renderPhoto(canvas, image, size, framing, {
    keepCorners,
    scale,
    fillCorners: false,
  });
  const context = canvas.getContext('2d');
  if (!context) return null;
  try {
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    // The pixels of a photo from another site cannot be read.
    return null;
  }
}
