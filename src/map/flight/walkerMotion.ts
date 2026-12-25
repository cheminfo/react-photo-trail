/** How long the walker takes to come up to speed, or to come to rest. */
export const RAMP_MS = 1500;

/**
 * The walker's speed over the next frame. It gathers speed after a start, a
 * pause or a photo, and slows down to stop on the next photo or at the end,
 * the way a camera dolly moves rather than a cursor: the camera following it
 * never lurches into motion or stops dead.
 * @param velocity - Its speed now, in metres per millisecond.
 * @param cruise - The speed it flies at, in metres per millisecond.
 * @param remaining - Metres to where it must stop next.
 * @param elapsedMs - Time since the last frame.
 * @returns Its speed, in metres per millisecond.
 */
export function walkerVelocity(
  velocity: number,
  cruise: number,
  remaining: number,
  elapsedMs: number,
): number {
  const rate = cruise / RAMP_MS;
  const change = rate * elapsedMs;
  const eased =
    velocity < cruise
      ? Math.min(cruise, velocity + change)
      : Math.max(cruise, velocity - change);
  // The speed from which braking at that rate stops right there.
  return Math.min(eased, Math.sqrt(2 * rate * Math.max(0, remaining)));
}

/** Where the walker is in a flight, as the frame loop moves it. */
export interface WalkerState {
  /** Metres flown. */
  distance: number;
  /** Metres per millisecond it moves at now. */
  velocity: number;
  /** The index of the next photo it stops on. */
  nextStop: number;
}

/**
 * Moves the walker one frame along the flight, stopping it exactly on the
 * next photo when it gets there.
 * @param state - The walker, moved in place.
 * @param stops - Metres along the flight of each photo, in order.
 * @param length - Metres of the whole flight.
 * @param cruise - The speed it flies at, in metres per millisecond.
 * @param elapsedMs - Time since the last frame.
 * @returns The index of the photo it has just stopped on, or -1.
 */
export function advanceWalker(
  state: WalkerState,
  stops: ReadonlyArray<{ distance: number }>,
  length: number,
  cruise: number,
  elapsedMs: number,
): number {
  const stop = stops[state.nextStop];
  const end = stop ? stop.distance : length;
  state.velocity = walkerVelocity(
    state.velocity,
    cruise,
    end - state.distance,
    elapsedMs,
  );
  const next = state.distance + state.velocity * elapsedMs;
  if (stop && next >= stop.distance) {
    state.distance = stop.distance;
    state.velocity = 0;
    return state.nextStop++;
  }
  state.distance = Math.min(next, length);
  return -1;
}
