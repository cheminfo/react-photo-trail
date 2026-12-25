import type { ColourEdit, ColourField } from './colour.ts';
import { isSameColour, readColour } from './colour.ts';
import type { CropRectangle, PixelSize } from './geometry.ts';
import {
  WHOLE_FRAME,
  cropPixels,
  fullCrop,
  isSameCrop,
  straightenedSize,
} from './geometry.ts';
import type { OrientationChange } from './orientation.ts';
import {
  composeOrientation,
  reorientCrop,
  uprightSize,
} from './orientation.ts';

/**
 * How to show a photo whose pixels never change. A field that would change
 * nothing is left out, so no retouch is `{}`.
 */
export interface PhotoEdit {
  /**
   * From 1 to 8, as EXIF numbers them, on top of the photo as it shows.
   * @default 1
   */
  orientation?: number;
  /**
   * Degrees, clockwise.
   * @default 0
   */
  straighten?: number;
  /** @default As much as the straightened photo has */
  crop?: CropRectangle;
  /** @default No correction */
  colour?: ColourEdit;
}

/**
 * Gives the crop of a retouch, which is as much as the photo has without one.
 * @param edit - The retouch.
 * @param size - The photo as stored.
 * @param keepCorners - Whether a straightened photo without a crop keeps its
 * empty corners.
 * @returns The crop.
 */
export function effectiveCrop(
  edit: PhotoEdit,
  size: PixelSize,
  keepCorners = false,
): CropRectangle {
  const { crop, orientation = 1, straighten = 0 } = edit;
  if (crop) return crop;
  if (keepCorners) return { ...WHOLE_FRAME };
  return fullCrop(uprightSize(size, orientation), straighten);
}

/**
 * Measures the photo a retouch gives.
 * @param edit - The retouch.
 * @param size - The photo as stored.
 * @param keepCorners - Whether a straightened photo without a crop keeps its
 * empty corners.
 * @returns Its size, in whole pixels.
 */
export function editedSize(
  edit: PhotoEdit,
  size: PixelSize,
  keepCorners = false,
): PixelSize {
  const { orientation = 1, straighten = 0 } = edit;
  const frame = straightenedSize(uprightSize(size, orientation), straighten);
  const crop = effectiveCrop(edit, size, keepCorners);
  const { width, height } = cropPixels(frame, crop);
  return { width, height };
}

/**
 * Turns the photo by a quarter, or mirrors it. The crop follows its subject.
 * @param edit - The retouch.
 * @param change - What the photo on screen does.
 * @returns The new retouch.
 */
export function withTurn(
  edit: PhotoEdit,
  change: OrientationChange,
): PhotoEdit {
  const { orientation = 1, straighten = 0, crop } = edit;
  // A reflection turns clockwise into anticlockwise.
  const isMirrored = change === 'flip-horizontal' || change === 'flip-vertical';
  const next: PhotoEdit = {
    ...edit,
    orientation: composeOrientation(orientation, change),
    straighten: isMirrored ? -straighten : straighten,
  };
  if (crop) next.crop = reorientCrop(crop, change);
  return cleanEdit(next);
}

/**
 * Straightens the photo. A crop drawn by hand stays where it is.
 * @param edit - The retouch.
 * @param degrees - The angle, clockwise.
 * @returns The new retouch.
 */
export function withStraighten(edit: PhotoEdit, degrees: number): PhotoEdit {
  return cleanEdit({ ...edit, straighten: degrees });
}

/**
 * Crops the photo.
 * @param edit - The retouch.
 * @param crop - The crop; null, or the largest one, is none.
 * @param size - The photo as stored.
 * @param keepCorners - Whether the largest crop keeps the empty corners of a
 * straightened photo.
 * @returns The new retouch.
 */
export function withCrop(
  edit: PhotoEdit,
  crop: CropRectangle | null,
  size: PixelSize,
  keepCorners = false,
): PhotoEdit {
  const { crop: _crop, ...others } = edit;
  if (!crop || isSameCrop(crop, effectiveCrop(others, size, keepCorners))) {
    return others;
  }
  return { ...others, crop };
}

/**
 * Moves one correction of the light or the colours.
 * @param edit - The retouch.
 * @param field - The correction.
 * @param value - Its new value.
 * @returns The new retouch.
 */
export function withColour(
  edit: PhotoEdit,
  field: ColourField,
  value: number,
): PhotoEdit {
  return cleanEdit({ ...edit, colour: { ...edit.colour, [field]: value } });
}

/**
 * Replaces every correction of the light and the colours.
 * @param edit - The retouch.
 * @param colour - The new corrections, if any.
 * @returns The new retouch.
 */
export function withColours(
  edit: PhotoEdit,
  colour: ColourEdit | undefined,
): PhotoEdit {
  return cleanEdit({ ...edit, colour });
}

/**
 * Tells whether a retouch changes nothing.
 * @param edit - The retouch.
 * @returns True when the photo stays as it is.
 */
export function isNeutralEdit(edit: PhotoEdit): boolean {
  return isSameEdit(edit, {});
}

/**
 * Compares two retouches.
 * @param first - A retouch.
 * @param second - Another one.
 * @returns True when both give the same photo.
 */
export function isSameEdit(first: PhotoEdit, second: PhotoEdit): boolean {
  if ((first.orientation ?? 1) !== (second.orientation ?? 1)) return false;
  if ((first.straighten ?? 0) !== (second.straighten ?? 0)) return false;
  if (!isSameColour(first.colour, second.colour)) return false;
  if (!first.crop || !second.crop) return first.crop === second.crop;
  return isSameCrop(first.crop, second.crop);
}

function cleanEdit(edit: PhotoEdit): PhotoEdit {
  const { orientation = 1, straighten = 0, crop } = edit;
  const next: PhotoEdit = {};
  if (orientation !== 1) next.orientation = orientation;
  if (straighten !== 0) next.straighten = straighten;
  if (crop) next.crop = crop;
  const colour = readColour(edit.colour);
  if (colour) next.colour = colour;
  return next;
}
