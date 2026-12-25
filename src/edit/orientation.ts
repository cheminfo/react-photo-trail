import type { CropRectangle, PixelSize } from './geometry.ts';

/** The quarter turns and mirrorings EXIF's `Orientation` can express. */
export type OrientationChange =
  | 'rotate-left'
  | 'rotate-right'
  | 'rotate-180'
  | 'flip-horizontal'
  | 'flip-vertical';

/** The orientation each change leads to, from orientations 1 to 8. */
const COMPOSITION: Record<OrientationChange, readonly number[]> = {
  'rotate-right': [6, 7, 8, 5, 2, 3, 4, 1],
  'rotate-left': [8, 5, 6, 7, 4, 1, 2, 3],
  'rotate-180': [3, 4, 1, 2, 7, 8, 5, 6],
  'flip-horizontal': [2, 1, 4, 3, 6, 5, 8, 7],
  'flip-vertical': [4, 3, 2, 1, 8, 7, 6, 5],
};

type Matrix = readonly [a: number, b: number, c: number, d: number];

const IDENTITY: Matrix = [1, 0, 0, 1];

const MATRICES: readonly Matrix[] = [
  IDENTITY,
  [-1, 0, 0, 1],
  [-1, 0, 0, -1],
  [1, 0, 0, -1],
  [0, 1, 1, 0],
  [0, 1, -1, 0],
  [0, -1, -1, 0],
  [0, -1, 1, 0],
];

/**
 * Tells whether a value names a change of orientation.
 * @param value - Anything.
 * @returns True when it does.
 */
export function isOrientationChange(
  value: unknown,
): value is OrientationChange {
  return typeof value === 'string' && Object.hasOwn(COMPOSITION, value);
}

/**
 * Composes a change onto an orientation.
 * @param orientation - From 1 to 8, as EXIF numbers them.
 * @param change - What the picture on screen does.
 * @returns The new orientation.
 */
export function composeOrientation(
  orientation: number,
  change: OrientationChange,
): number {
  const composed = COMPOSITION[change];
  return composed[orientation - 1] ?? composed[0] ?? 1;
}

/**
 * Tells whether an orientation turns the stored picture by a quarter.
 * @param orientation - From 1 to 8, as EXIF numbers them.
 * @returns True when the width on screen is the stored height.
 */
export function orientationSwapsAxes(orientation: number): boolean {
  return orientation >= 5 && orientation <= 8;
}

/**
 * Tells whether a change swaps the width and the height of the picture.
 * @param change - What the picture on screen does.
 * @returns True for a quarter turn.
 */
export function changeSwapsAxes(change: OrientationChange): boolean {
  return change === 'rotate-left' || change === 'rotate-right';
}

/**
 * Gives what draws an orientation upright.
 * @param orientation - From 1 to 8, as EXIF numbers them.
 * @returns The first four numbers of a canvas transform.
 */
export function orientationMatrix(orientation: number): Matrix {
  return MATRICES[orientation - 1] ?? IDENTITY;
}

/**
 * Measures a picture once turned upright.
 * @param size - The picture as stored.
 * @param orientation - From 1 to 8, as EXIF numbers them.
 * @returns Its size on screen.
 */
export function uprightSize(size: PixelSize, orientation: number): PixelSize {
  const { width, height } = size;
  return orientationSwapsAxes(orientation)
    ? { width: height, height: width }
    : { width, height };
}

/**
 * Moves a crop with the picture under it.
 * @param crop - The crop before the change.
 * @param change - What the picture on screen does.
 * @returns The crop around the same subject.
 */
export function reorientCrop(
  crop: CropRectangle,
  change: OrientationChange,
): CropRectangle {
  const { x, y, width, height } = crop;
  switch (change) {
    case 'rotate-right':
      return { x: 1 - y - height, y: x, width: height, height: width };
    case 'rotate-left':
      return { x: y, y: 1 - x - width, width: height, height: width };
    case 'rotate-180':
      return { x: 1 - x - width, y: 1 - y - height, width, height };
    case 'flip-horizontal':
      return { x: 1 - x - width, y, width, height };
    case 'flip-vertical':
      return { x, y: 1 - y - height, width, height };
    // no default
  }
}
