import type { PointerEvent } from 'react';
import { useRef, useState } from 'react';

import type { CropDrag, CropHandle, Point } from '../edit/cropGesture.ts';
import { isDeliberateCrop, movedCrop, pointIn } from '../edit/cropGesture.ts';
import type { CropRectangle } from '../edit/geometry.ts';
import type { PointerPosition } from '../pointer/pinch.ts';
import { readPinch } from '../pointer/pinch.ts';

import type { EditorCamera } from './useEditorCamera.ts';

interface EditorGestureOptions {
  /** The picture the crop is measured on. */
  surface: HTMLElement | null;
  /** The crop on screen, which is the whole photo when there is none. */
  crop: CropRectangle;
  isCropped: boolean;
  /** Null takes the crop off. */
  onCrop: (crop: CropRectangle | null) => void;
  camera: EditorCamera;
  /** Whether a drag moves the picture instead of cropping it. */
  isMoving: boolean;
}

interface HeldCrop extends CropDrag {
  reached: CropRectangle;
  /** What to go back to when the drag turns out to be a pinch. */
  before: CropRectangle | null;
}

/**
 * Crops with one finger or the mouse, zooms and slides with two fingers. The
 * element under the pointer says what it holds in its `data-handle`.
 * @param options - The crop and the camera.
 * @returns The handlers for the element around the picture.
 */
export function useEditorGestures(options: EditorGestureOptions) {
  const { surface, crop, isCropped, onCrop, camera, isMoving } = options;
  const pointers = useRef(new Map<number, PointerPosition>());
  const held = useRef<HeldCrop | null>(null);
  const isSliding = useRef(false);
  const [isPanning, setIsPanning] = useState(false);

  function locate(event: PointerPosition): Point {
    const box = surface?.getBoundingClientRect();
    return box ? pointIn(box, event.clientX, event.clientY) : { x: 0, y: 0 };
  }

  function slide(isOn: boolean) {
    isSliding.current = isOn;
    setIsPanning(isOn);
  }

  function cancelCrop() {
    if (held.current) onCrop(held.current.before);
    held.current = null;
  }

  function onPointerDown(event: PointerEvent) {
    const { button, pointerId, clientX, clientY } = event;
    const isMiddle = button === 1;
    if (!isMiddle && button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    event.preventDefault();
    target.setPointerCapture(pointerId);
    pointers.current.set(pointerId, { clientX, clientY });
    if (pointers.current.size > 1) {
      cancelCrop();
      slide(true);
      return;
    }
    if (isMiddle || isMoving) {
      slide(true);
      return;
    }
    const name = target.closest<HTMLElement>('[data-handle]')?.dataset.handle;
    if (!name) return;
    held.current = {
      handle: name as CropHandle,
      start: locate(event),
      from: crop,
      reached: crop,
      before: isCropped ? crop : null,
    };
  }

  function onPointerMove(event: PointerEvent) {
    const { pointerId, clientX, clientY } = event;
    const last = pointers.current.get(pointerId);
    if (!last) return;
    const before = readPinch(pointers.current);
    pointers.current.set(pointerId, { clientX, clientY });
    const after = readPinch(pointers.current);
    if (before && after) {
      camera.zoomAt(after.spread / before.spread, after.x, after.y);
      camera.moveBy(after.x - before.x, after.y - before.y);
      return;
    }
    if (isSliding.current) {
      camera.moveBy(clientX - last.clientX, clientY - last.clientY);
      return;
    }
    const drag = held.current;
    if (!drag) return;
    drag.reached = movedCrop(drag, locate(event));
    if (isDeliberateCrop(drag.reached)) onCrop(drag.reached);
  }

  function release(event: PointerEvent): boolean {
    const isKnown = pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) slide(false);
    return isKnown;
  }

  function onPointerUp(event: PointerEvent) {
    if (!release(event)) return;
    const drag = held.current;
    held.current = null;
    const isTap = drag?.handle === 'new' && !isDeliberateCrop(drag.reached);
    if (isTap) onCrop(null);
  }

  function onPointerCancel(event: PointerEvent) {
    if (release(event)) cancelCrop();
  }

  return {
    isPanning,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
