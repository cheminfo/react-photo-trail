import type { Map as MapInstance } from 'maplibre-gl';

/** A resized map is told about once it settles. */
const RESIZE_SETTLE_MS = 300;

/** What the flight does about the user's hands on the map. */
export interface GestureHandlers {
  /** A drag, turn or tilt: the flight pauses. */
  onTakeOver: () => void;
  /** A zoom of the user's own has ended. */
  onZoomed: () => void;
  /** The map has a new size, and has kept it a moment. */
  onResized: () => void;
}

/**
 * Listens, during a flight, to what the user does to the map.
 * @param map - The map.
 * @param handlers - What to do about it.
 * @param handlers.onTakeOver - On a drag, turn or tilt.
 * @param handlers.onZoomed - After a zoom.
 * @param handlers.onResized - After a resize.
 * @returns Stops listening.
 */
export function watchGestures(
  map: MapInstance,
  { onTakeOver, onZoomed, onResized }: GestureHandlers,
): () => void {
  const takeOver = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent) onTakeOver();
  };
  const zoomed = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent) onZoomed();
  };
  let settling: ReturnType<typeof setTimeout> | undefined;
  const resized = () => {
    clearTimeout(settling);
    settling = setTimeout(onResized, RESIZE_SETTLE_MS);
  };
  map.on('dragstart', takeOver);
  map.on('rotatestart', takeOver);
  map.on('pitchstart', takeOver);
  map.on('zoomend', zoomed);
  map.on('resize', resized);
  return () => {
    clearTimeout(settling);
    map.off('dragstart', takeOver);
    map.off('rotatestart', takeOver);
    map.off('pitchstart', takeOver);
    map.off('zoomend', zoomed);
    map.off('resize', resized);
  };
}
