import type { PixelBox } from '../edit/geometry.ts';
import type { Camera, Room } from '../edit/view.ts';
import { withinLimit } from '../edit/view.ts';

/** Every picture opens whole and in the middle. */
export const RESTING: Camera = { zoom: 1, panX: 0, panY: 0 };

/**
 * Tells whether a picture is as it was opened.
 * @param camera - The zoom and the pan.
 * @returns True when it is whole.
 */
export function isResting(camera: Camera): boolean {
  return camera.zoom === 1;
}

/**
 * Gives the pan in force: a picture never leaves an edge it can cover.
 * @param frame - The picture at rest.
 * @param room - The element it is shown in.
 * @param camera - The zoom and the pan.
 * @returns The pan, in pixels.
 */
export function heldPan(
  frame: PixelBox,
  room: Room,
  camera: Camera,
): { x: number; y: number } {
  return {
    x: withinLimit(camera.panX, (frame.width * camera.zoom - room.width) / 2),
    y: withinLimit(camera.panY, (frame.height * camera.zoom - room.height) / 2),
  };
}

/**
 * Places a zoomed picture as a box. A CSS transform would enlarge pixels already
 * drawn; laid out at its size, the picture is drawn at that size.
 * @param frame - The picture at rest.
 * @param room - The element it is shown in.
 * @param camera - The zoom and the pan.
 * @returns The box, in pixels of the room.
 */
export function placedPicture(
  frame: PixelBox,
  room: Room,
  camera: Camera,
): PixelBox {
  const pan = heldPan(frame, room, camera);
  const width = frame.width * camera.zoom;
  const height = frame.height * camera.zoom;
  return {
    width,
    height,
    left: (room.width - width) / 2 + pan.x,
    top: (room.height - height) / 2 + pan.y,
  };
}

/**
 * Zooms about a point of the room, which stays over the same detail.
 * @param frame - The picture at rest.
 * @param room - The element it is shown in.
 * @param camera - The zoom and the pan now.
 * @param next - The new zoom.
 * @param x - The point, from the left of the room.
 * @param y - The point, from the top of the room.
 * @returns The new zoom and pan.
 */
export function zoomAt(
  frame: PixelBox,
  room: Room,
  camera: Camera,
  next: number,
  x: number,
  y: number,
): Camera {
  const pan = heldPan(frame, room, camera);
  const factor = next / camera.zoom;
  const fromMiddleX = x - room.width / 2;
  const fromMiddleY = y - room.height / 2;
  return {
    zoom: next,
    panX: fromMiddleX - (fromMiddleX - pan.x) * factor,
    panY: fromMiddleY - (fromMiddleY - pan.y) * factor,
  };
}

/**
 * Slides a picture by a drag.
 * @param from - The zoom and the pan when the drag began.
 * @param dx - How far it went to the right.
 * @param dy - How far it went down.
 * @param frame - The picture at rest.
 * @param room - The element it is shown in.
 * @returns The new zoom and pan.
 */
export function pannedBy(
  from: Camera,
  dx: number,
  dy: number,
  frame: PixelBox,
  room: Room,
): Camera {
  const pan = heldPan(frame, room, from);
  return { zoom: from.zoom, panX: pan.x + dx, panY: pan.y + dy };
}
