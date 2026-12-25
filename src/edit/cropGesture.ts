import type { CropRectangle } from './geometry.ts';

export const CORNERS = ['nw', 'ne', 'sw', 'se'] as const;

/** What a drag holds: a corner, the crop itself, or a new one. */
export type CropHandle = 'new' | 'move' | (typeof CORNERS)[number];

/** A position, as fractions of the picture. */
export interface Point {
  x: number;
  y: number;
}

export interface CropDrag {
  handle: CropHandle;
  start: Point;
  from: CropRectangle;
}

/** A smaller rectangle was a tap. */
const MINIMUM = 0.05;

/**
 * Locates a pointer over an element.
 * @param box - The box of the element on screen.
 * @param box.left - Its left edge.
 * @param box.top - Its top edge.
 * @param box.width - Its width.
 * @param box.height - Its height.
 * @param clientX - The pointer, from the left of the window.
 * @param clientY - The pointer, from the top of the window.
 * @returns Fractions of the element, from 0 to 1 even outside it.
 */
export function pointIn(
  box: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
): Point {
  return {
    x: clamp((clientX - box.left) / box.width, 1),
    y: clamp((clientY - box.top) / box.height, 1),
  };
}

/**
 * Gives the crop a drag has reached.
 * @param drag - What is dragged, and from where.
 * @param point - Where the pointer is.
 * @returns The crop.
 */
export function movedCrop(drag: CropDrag, point: Point): CropRectangle {
  const { handle, start, from } = drag;
  if (handle === 'new') return boxBetween(start, point);
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  if (handle === 'move') {
    return {
      ...from,
      x: clamp(from.x + dx, 1 - from.width),
      y: clamp(from.y + dy, 1 - from.height),
    };
  }
  // The opposite corner stays. The distance to the finger is kept, so that a
  // corner does not jump under it.
  const isWest = handle === 'nw' || handle === 'sw';
  const isNorth = handle === 'nw' || handle === 'ne';
  const right = from.x + from.width;
  const bottom = from.y + from.height;
  return boxBetween(
    { x: isWest ? right : from.x, y: isNorth ? bottom : from.y },
    {
      x: clamp((isWest ? from.x : right) + dx, 1),
      y: clamp((isNorth ? from.y : bottom) + dy, 1),
    },
  );
}

/**
 * Tells whether a crop was drawn on purpose.
 * @param crop - What a drag left.
 * @returns False for a tap.
 */
export function isDeliberateCrop(crop: CropRectangle): boolean {
  return crop.width >= MINIMUM && crop.height >= MINIMUM;
}

function boxBetween(first: Point, second: Point): CropRectangle {
  return {
    x: Math.min(first.x, second.x),
    y: Math.min(first.y, second.y),
    width: Math.abs(first.x - second.x),
    height: Math.abs(first.y - second.y),
  };
}

function clamp(value: number, high: number): number {
  return Math.min(high, Math.max(0, value));
}
