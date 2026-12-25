import type { PixelBox } from '../edit/geometry.ts';

/** What an `<img>` says of the picture in it. */
export interface PictureElementBox {
  naturalWidth: number;
  naturalHeight: number;
  clientWidth: number;
  clientHeight: number;
  offsetLeft: number;
  offsetTop: number;
}

export const EMPTY_FRAME: PixelBox = { left: 0, top: 0, width: 0, height: 0 };

/**
 * Finds the picture inside an `<img>` drawn with `object-fit: scale-down`, which
 * leaves empty bands around it and never enlarges it.
 * @param box - The element.
 * @returns The picture, or null while there is nothing to measure.
 */
export function pictureFrame(box: PictureElementBox): PixelBox | null {
  if (!box.naturalWidth || !box.clientWidth) return null;
  const scale = Math.min(
    box.clientWidth / box.naturalWidth,
    box.clientHeight / box.naturalHeight,
    1,
  );
  const width = box.naturalWidth * scale;
  const height = box.naturalHeight * scale;
  return {
    left: box.offsetLeft + (box.clientWidth - width) / 2,
    top: box.offsetTop + (box.clientHeight - height) / 2,
    width,
    height,
  };
}

/**
 * Compares two boxes.
 * @param first - A box.
 * @param second - Another one.
 * @returns True when they are the very same.
 */
export function sameFrame(first: PixelBox, second: PixelBox): boolean {
  return (
    first.left === second.left &&
    first.top === second.top &&
    first.width === second.width &&
    first.height === second.height
  );
}
