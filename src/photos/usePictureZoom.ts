import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { PixelBox } from '../edit/geometry.ts';
import type { Camera, Room } from '../edit/view.ts';
import { wheelZoom, withinZoom } from '../edit/view.ts';
import type { PointerPosition } from '../pointer/pinch.ts';
import { readPinch } from '../pointer/pinch.ts';

import {
  RESTING,
  isResting,
  pannedBy,
  placedPicture,
  zoomAt,
} from './pictureZoom.ts';

export interface PictureZoomOptions {
  /** The element the picture is shown in; the wheel is caught on it. */
  stage: HTMLElement | null;
  /** The picture at rest, from `usePictureFrame`. */
  frame: PixelBox;
  room: Room;
  /** Another picture opens whole, however far into the last one. */
  pictureKey: string | number | null;
  /** @default true */
  isEnabled?: boolean;
  /**
   * How far in this picture goes, given where it is drawn.
   * @default 6 times
   */
  maxZoom?: (frame: PixelBox) => number;
}

export interface PictureZoom {
  /** Where to draw the picture, and all that is drawn on it. */
  placed: PixelBox;
  isZoomed: boolean;
  /** 1 is the whole picture. */
  factor: number;
  isPanning: boolean;
  /** For the picture, whose `touch-action` must be `none` for two fingers. */
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Goes back to the whole picture. */
  reset: () => void;
}

/**
 * Zooms a picture with the wheel or two fingers, and slides it with a drag.
 * @param options - Where the picture is.
 * @returns Where to draw it, and what moves it.
 */
export function usePictureZoom(options: PictureZoomOptions): PictureZoom {
  const { stage, frame, room, pictureKey, isEnabled = true, maxZoom } = options;
  const [camera, setCamera] = useState(RESTING);
  const [isPanning, setIsPanning] = useState(false);
  const zoomedKey = isEnabled ? pictureKey : null;
  const [shownKey, setShownKey] = useState(zoomedKey);
  if (shownKey !== zoomedKey) {
    setShownKey(zoomedKey);
    setCamera(RESTING);
  }
  const pointers = useRef(new Map<number, PointerPosition>());

  // Two events of one frame must not both start from the camera last drawn.
  const live = useRef({ camera, stage, frame, room, isEnabled, maxZoom });
  useLayoutEffect(() => {
    live.current = { camera, stage, frame, room, isEnabled, maxZoom };
  });

  const move = useCallback((next: Camera) => {
    const kept = next.zoom === 1 ? RESTING : next;
    live.current.camera = kept;
    setCamera(kept);
  }, []);
  const reset = useCallback(() => move(RESTING), [move]);

  const zoomTo = useCallback(
    (next: number, clientX: number, clientY: number) => {
      const held = live.current;
      const box = held.stage?.getBoundingClientRect();
      if (!box || next === held.camera.zoom) return;
      const x = clientX - box.left;
      const y = clientY - box.top;
      move(zoomAt(held.frame, held.room, held.camera, next, x, y));
    },
    [move],
  );

  // React listens to the wheel passively, and the page must not scroll.
  useEffect(() => {
    if (!stage) return;
    function onWheel(event: WheelEvent) {
      const held = live.current;
      if (!held.isEnabled || !held.frame.width) return;
      event.preventDefault();
      const max = held.maxZoom?.(held.frame);
      const next = wheelZoom(held.camera.zoom, event, max);
      zoomTo(next, event.clientX, event.clientY);
    }
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [stage, zoomTo]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const { isEnabled: isMovable, camera: from } = live.current;
      if (!isMovable || event.button !== 0) return;
      const isTouch = event.pointerType === 'touch';
      if (!isTouch && isResting(from)) return;
      event.preventDefault();
      const { currentTarget: target, pointerId } = event;
      target.setPointerCapture(pointerId);
      const held = pointers.current;
      held.set(pointerId, event);
      setIsPanning(!isResting(from));

      function onMove(moved: PointerEvent) {
        const last = held.get(moved.pointerId);
        if (moved.pointerId !== pointerId || !last) return;
        const before = readPinch(held);
        held.set(pointerId, moved);
        const after = readPinch(held);
        const at = live.current;
        if (before && after) {
          const max = at.maxZoom?.(at.frame);
          const next = at.camera.zoom * (after.spread / before.spread);
          zoomTo(withinZoom(next, max), after.x, after.y);
        }
        const isPinch = before !== null && after !== null;
        const dx = isPinch ? after.x - before.x : moved.clientX - last.clientX;
        const dy = isPinch ? after.y - before.y : moved.clientY - last.clientY;
        move(pannedBy(at.camera, dx, dy, at.frame, at.room));
      }
      function onUp(ended: PointerEvent) {
        if (ended.pointerId !== pointerId) return;
        held.delete(pointerId);
        target.removeEventListener('pointermove', onMove);
        target.removeEventListener('pointerup', onUp);
        target.removeEventListener('pointercancel', onUp);
        if (held.size === 0) setIsPanning(false);
      }
      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', onUp);
      target.addEventListener('pointercancel', onUp);
    },
    [move, zoomTo],
  );

  return {
    placed: placedPicture(frame, room, camera),
    isZoomed: !isResting(camera),
    factor: camera.zoom,
    isPanning,
    onPointerDown,
    reset,
  };
}
