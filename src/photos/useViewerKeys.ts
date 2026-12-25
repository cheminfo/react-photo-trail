import { useEffect, useLayoutEffect, useRef } from 'react';

interface ViewerKeyActions {
  onPrevious: () => void;
  onNext: () => void;
  onPlay: () => void;
}

/**
 * Listens to the arrow keys and the space bar while the viewer is open.
 * @param actions - What each key does.
 */
export function useViewerKeys(actions: ViewerKeyActions): void {
  const latest = useRef(actions);
  useLayoutEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowLeft') latest.current.onPrevious();
      else if (event.key === 'ArrowRight') latest.current.onNext();
      else if (event.key === ' ') latest.current.onPlay();
      else return;
      // Space would press the button that has the focus as well.
      event.preventDefault();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
