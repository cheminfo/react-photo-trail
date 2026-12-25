import { useEffect, useLayoutEffect, useRef } from 'react';

interface EditorKeyActions {
  onSave: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
  /** Space held down moves the picture with the next drag. */
  onSpace: (isHeld: boolean) => void;
}

/** How much one press on a button or a key zooms. */
export const ZOOM_STEP = 1.5;

/**
 * Listens to the keyboard while the editor is open.
 * @param actions - What each key does.
 */
export function useEditorKeys(actions: EditorKeyActions): void {
  const latest = useRef(actions);
  useLayoutEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { onSave, onFit, onZoom, onSpace } = latest.current;
      const isOnButton = event.target instanceof HTMLButtonElement;
      if (event.key === 'Enter' && !isOnButton) onSave();
      else if (event.key === ' ' && !isOnButton) onSpace(true);
      else if (event.key === '0') onFit();
      else if (event.key === '+' || event.key === '=') onZoom(ZOOM_STEP);
      else if (event.key === '-') onZoom(1 / ZOOM_STEP);
      else return;
      event.preventDefault();
    }
    function onKeyUp(event: KeyboardEvent) {
      if (event.key === ' ') latest.current.onSpace(false);
    }
    // A key held while the window loses the focus never says it was released.
    function onBlur() {
      latest.current.onSpace(false);
    }

    globalThis.addEventListener('keydown', onKeyDown);
    globalThis.addEventListener('keyup', onKeyUp);
    globalThis.addEventListener('blur', onBlur);
    return () => {
      globalThis.removeEventListener('keydown', onKeyDown);
      globalThis.removeEventListener('keyup', onKeyUp);
      globalThis.removeEventListener('blur', onBlur);
    };
  }, []);
}
