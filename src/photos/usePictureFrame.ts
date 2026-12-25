import { useCallback, useEffect, useState } from 'react';

import type { PixelBox } from '../edit/geometry.ts';
import type { Room } from '../edit/view.ts';

import { EMPTY_FRAME, pictureFrame, sameFrame } from './pictureFrame.ts';

export interface MeasuredPicture {
  /** The element the picture is shown in, once it is on the page. */
  stage: HTMLElement | null;
  image: HTMLImageElement | null;
  /** Changes with the picture, which may be drawn in the same element. */
  pictureKey: string | number | null;
}

const NO_ROOM: Room = { width: 0, height: 0 };

/**
 * Follows where a picture is drawn while its element, or the picture in it,
 * changes size.
 * @param what - The two elements.
 * @returns The picture, the room around it, and what measures them again: call
 * it when the image is loaded.
 */
export function usePictureFrame(what: MeasuredPicture): {
  frame: PixelBox;
  room: Room;
  measure: () => void;
} {
  const { stage, image, pictureKey } = what;
  const [frame, setFrame] = useState(EMPTY_FRAME);
  const [room, setRoom] = useState(NO_ROOM);

  const measure = useCallback(() => {
    if (stage) {
      const { clientWidth: width, clientHeight: height } = stage;
      setRoom((known) =>
        known.width === width && known.height === height
          ? known
          : { width, height },
      );
    }
    // A zoomed picture carries the box of its zoom, not the one it rests in.
    if (!image || image.style.width) return;
    const next = pictureFrame(image);
    if (next) setFrame((known) => (sameFrame(known, next) ? known : next));
  }, [stage, image]);

  useEffect(() => {
    if (!stage) return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    if (image) observer.observe(image);
    return () => observer.disconnect();
  }, [stage, image, pictureKey, measure]);

  return { frame, room, measure };
}
