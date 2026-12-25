import { useEffect, useLayoutEffect, useRef } from 'react';

/** How long a photo stays, unless told otherwise. */
export const SLIDE_MS = 4000;

/**
 * Moves on by itself until it is stopped.
 * @param isPlaying - Whether the slideshow plays.
 * @param everyMs - How long each photo stays.
 * @param onNext - Called when the time is up. Changing it does not restart the
 * clock.
 */
export function useSlideshow(
  isPlaying: boolean,
  everyMs: number,
  onNext: () => void,
): void {
  const latest = useRef(onNext);
  useLayoutEffect(() => {
    latest.current = onNext;
  });

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => latest.current(), everyMs);
    return () => clearInterval(timer);
  }, [isPlaying, everyMs]);
}
