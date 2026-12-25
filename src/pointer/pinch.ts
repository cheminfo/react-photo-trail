/** Two fingers: where their middle is, and how far apart they are. */
export interface Pinch {
  x: number;
  y: number;
  spread: number;
}

export interface PointerPosition {
  clientX: number;
  clientY: number;
}

/**
 * Reads two fingers.
 * @param pointers - The fingers on the screen.
 * @returns The pinch, or null unless there are exactly two.
 */
export function readPinch(
  pointers: ReadonlyMap<number, PointerPosition>,
): Pinch | null {
  if (pointers.size !== 2) return null;
  const [first, second] = pointers.values();
  if (!first || !second) return null;
  return {
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
    // Two fingers never touch the same point, but two events may say so.
    spread: Math.max(
      1,
      Math.hypot(
        first.clientX - second.clientX,
        first.clientY - second.clientY,
      ),
    ),
  };
}
