import type { PixelBox, PixelSize } from './geometry.ts';

/** As far in as a picture is pushed. Beyond this it is pixels, not detail. */
export const MAX_ZOOM = 6;

/** The element a picture is fitted into, in pixels. */
export type Room = PixelSize;

/** What the viewer asked for, before any clamping. */
export interface Camera {
  zoom: number;
  panX: number;
  panY: number;
}

export interface Placement extends PixelBox {
  /** The pan in force, once held to the edges of the room. */
  offsetX: number;
  offsetY: number;
}

/**
 * Fits a picture into a room.
 * @param frame - The picture.
 * @param room - The room.
 * @returns Its size on screen, zero in a room not measured yet.
 */
export function fittedSize(frame: PixelSize, room: Room): PixelSize {
  const scale = Math.min(room.width / frame.width, room.height / frame.height);
  if (!Number.isFinite(scale) || scale <= 0) return { width: 0, height: 0 };
  return { width: frame.width * scale, height: frame.height * scale };
}

/**
 * Holds a pan, so that the picture never leaves the edge of the room and sits in
 * the middle when it fits.
 * @param value - The pan.
 * @param limit - How far it may go either way; negative when the picture fits.
 * @returns The pan in force.
 */
export function withinLimit(value: number, limit: number): number {
  const bound = Math.max(0, limit);
  return Math.min(bound, Math.max(-bound, value));
}

/**
 * Holds a zoom between the whole picture and a ceiling.
 * @param value - The zoom.
 * @param max - The ceiling.
 * @returns The zoom in force.
 */
export function withinZoom(value: number, max: number = MAX_ZOOM): number {
  return Math.min(max, Math.max(1, value));
}

/**
 * Places a picture in a room: fitted, zoomed, then panned.
 * @param frame - The picture.
 * @param room - The room.
 * @param camera - The zoom and the pan.
 * @returns Its box in the room, in pixels.
 */
export function placeFrame(
  frame: PixelSize,
  room: Room,
  camera: Camera,
): Placement {
  const fitted = fittedSize(frame, room);
  const width = fitted.width * camera.zoom;
  const height = fitted.height * camera.zoom;
  const offsetX = withinLimit(camera.panX, (width - room.width) / 2);
  const offsetY = withinLimit(camera.panY, (height - room.height) / 2);
  return {
    width,
    height,
    left: (room.width - width) / 2 + offsetX,
    top: (room.height - height) / 2 + offsetY,
    offsetX,
    offsetY,
  };
}

/**
 * Zooms about a point of the room, which stays over the same detail.
 * @param frame - The picture.
 * @param room - The room.
 * @param camera - The zoom and the pan now.
 * @param next - The new zoom.
 * @param x - The point, from the left of the room.
 * @param y - The point, from the top of the room.
 * @returns The new zoom and pan.
 */
export function zoomAbout(
  frame: PixelSize,
  room: Room,
  camera: Camera,
  next: number,
  x: number,
  y: number,
): Camera {
  // The pan in force is where the picture is; the asked one may be past the edge.
  const { offsetX, offsetY } = placeFrame(frame, room, camera);
  const factor = next / camera.zoom;
  const fromMiddleX = x - room.width / 2;
  const fromMiddleY = y - room.height / 2;
  return {
    zoom: next,
    panX: fromMiddleX - (fromMiddleX - offsetX) * factor,
    panY: fromMiddleY - (fromMiddleY - offsetY) * factor,
  };
}

/**
 * Gives the zoom a wheel, or a pinch on a trackpad, asks for.
 * @param zoom - The zoom now.
 * @param event - The wheel event.
 * @param event.deltaY - How far it turned.
 * @param event.deltaMode - 1 when it counts lines.
 * @param event.ctrlKey - True for a pinch.
 * @param max - The ceiling.
 * @returns The new zoom.
 */
export function wheelZoom(
  zoom: number,
  event: { deltaY: number; deltaMode: number; ctrlKey: boolean },
  max: number = MAX_ZOOM,
): number {
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
  return withinZoom(
    zoom * Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.002)),
    max,
  );
}
