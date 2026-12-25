export type Triple = [red: number, green: number, blue: number];

/**
 * Stretches each channel on its own. It gives its black back to an old print
 * that turned red, which no correction shared by the three channels can do.
 */
export interface ColourLevels {
  /** The value of each channel that becomes 0, as a fraction of full scale. */
  low: Triple;
  /** The value of each channel that becomes full scale, as a fraction of it. */
  high: Triple;
}

/** The levels that change nothing. */
export const NEUTRAL_LEVELS: Readonly<ColourLevels> = {
  low: [0, 0, 0],
  high: [1, 1, 1],
};

/** Stretching a channel more than four times shows more noise than photo. */
const LOWEST_SPAN = 0.25;

/**
 * Compares two levels, absent ones being neutral.
 * @param first - Some levels, if any.
 * @param second - Other ones, if any.
 * @returns True when both give the same picture.
 */
export function isSameLevels(
  first: ColourLevels = NEUTRAL_LEVELS,
  second: ColourLevels = NEUTRAL_LEVELS,
): boolean {
  for (let channel = 0; channel < 3; channel++) {
    if (first.low[channel] !== second.low[channel]) return false;
    if (first.high[channel] !== second.high[channel]) return false;
  }
  return true;
}

/**
 * Reads stored levels. What is out of range is clamped, and the two ends of a
 * channel are kept apart.
 * @param value - Anything.
 * @returns The levels, or undefined when they are unreadable or change nothing.
 */
export function readLevels(value: unknown): ColourLevels | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { low, high } = value as Record<string, unknown>;
  if (!isTriple(low) || !isTriple(high)) return undefined;
  const levels: ColourLevels = { low: [0, 0, 0], high: [1, 1, 1] };
  for (const channel of [0, 1, 2] as const) {
    const start = Math.min(1 - LOWEST_SPAN, Math.max(0, low[channel]));
    levels.low[channel] = start;
    levels.high[channel] = Math.min(
      1,
      Math.max(start + LOWEST_SPAN, high[channel]),
    );
  }
  return isSameLevels(levels) ? undefined : levels;
}

function isTriple(value: unknown): value is Triple {
  if (!Array.isArray(value) || value.length !== 3) return false;
  for (let channel = 0; channel < 3; channel++) {
    if (!Number.isFinite(value[channel])) return false;
  }
  return true;
}
