import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { PixelSize } from '../edit/geometry.ts';
import type { Camera, Placement, Room } from '../edit/view.ts';
import { placeFrame, wheelZoom, withinZoom, zoomAbout } from '../edit/view.ts';

export interface EditorCamera {
  /** Where the picture is drawn. */
  place: Placement;
  zoom: number;
  fit: () => void;
  /** Zooms about the middle of the room. */
  zoomBy: (factor: number) => void;
  /** Zooms about a point of the window. */
  zoomAt: (factor: number, clientX: number, clientY: number) => void;
  moveBy: (dx: number, dy: number) => void;
}

const WHOLE: Camera = { zoom: 1, panX: 0, panY: 0 };

/**
 * Fits a picture into an element, then zooms and slides it.
 * @param element - The element, once it is on the page.
 * @param frame - The picture, straightened.
 * @param resetKey - The picture is whole again when this changes.
 * @returns Where to draw it, and what moves it.
 */
export function useEditorCamera(
  element: HTMLElement | null,
  frame: PixelSize,
  resetKey: string | number | undefined,
): EditorCamera {
  const [room, setRoom] = useState<Room>({ width: 0, height: 0 });
  const [camera, setCamera] = useState(WHOLE);
  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setCamera(WHOLE);
  }

  // Two events of one frame must not both start from the camera last drawn.
  const live = useRef({ element, frame, room, camera });
  useLayoutEffect(() => {
    live.current = { element, frame, room, camera };
  });

  const move = useCallback((next: Camera) => {
    live.current.camera = next;
    setCamera(next);
  }, []);

  const zoomTo = useCallback(
    (next: number, clientX: number, clientY: number) => {
      const held = live.current;
      const box = held.element?.getBoundingClientRect();
      if (!box) return;
      const x = clientX - box.left;
      const y = clientY - box.top;
      move(zoomAbout(held.frame, held.room, held.camera, next, x, y));
    },
    [move],
  );
  const zoomAt = useCallback(
    (factor: number, clientX: number, clientY: number) => {
      zoomTo(withinZoom(live.current.camera.zoom * factor), clientX, clientY);
    },
    [zoomTo],
  );
  const zoomBy = useCallback(
    (factor: number) => {
      const box = live.current.element?.getBoundingClientRect();
      if (!box) return;
      zoomAt(factor, box.left + box.width / 2, box.top + box.height / 2);
    },
    [zoomAt],
  );
  const moveBy = useCallback(
    (dx: number, dy: number) => {
      const held = live.current;
      const at = placeFrame(held.frame, held.room, held.camera);
      const { zoom } = held.camera;
      move({ zoom, panX: at.offsetX + dx, panY: at.offsetY + dy });
    },
    [move],
  );
  const fit = useCallback(() => move(WHOLE), [move]);

  useEffect(() => {
    if (!element) return;
    const observed = element;
    const observer = new ResizeObserver(() => {
      setRoom({ width: observed.clientWidth, height: observed.clientHeight });
    });
    // React listens to the wheel passively, and the page must not scroll.
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const next = wheelZoom(live.current.camera.zoom, event);
      zoomTo(next, event.clientX, event.clientY);
    }
    observer.observe(observed);
    observed.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      observer.disconnect();
      observed.removeEventListener('wheel', onWheel);
    };
  }, [element, zoomTo]);

  const place = placeFrame(frame, room, camera);
  return { place, zoom: camera.zoom, fit, zoomBy, zoomAt, moveBy };
}
