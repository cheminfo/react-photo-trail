/**
 * Colour correction, restricted to what one matrix and one offset can say. A
 * browser previews it with an SVG `feColorMatrix`, a canvas and an image library
 * replay the same numbers, so what is tuned on screen is what gets written.
 */
import type { ColourLevels, Triple } from './levels.ts';
import { NEUTRAL_LEVELS, isSameLevels, readLevels } from './levels.ts';

/** Rec.709, the weights a pixel's own luminance is measured with. */
export const LUMA: Triple = [0.2126, 0.7152, 0.0722];

const MIDDLE_GREY = 127.5;
const FULL_SCALE = 255;
/** How far a full swing of temperature or tint pushes a channel. */
const TRIM = 0.3;

/** A correction. Every field is optional, and absent means neutral. */
export interface ColourEdit {
  /**
   * Stretches each channel on its own, before the other corrections.
   * @default Every channel as it is
   */
  levels?: ColourLevels;
  /**
   * Stops: every channel is multiplied by `2 ** exposure`.
   * @default 0
   */
  exposure?: number;
  /**
   * A slope of `2 ** contrast` about the middle grey.
   * @default 0
   */
  contrast?: number;
  /**
   * 0 drains the colour, 2 doubles each channel's distance from grey.
   * @default 1
   */
  saturation?: number;
  /**
   * From -1, cool, to 1, warm.
   * @default 0
   */
  temperature?: number;
  /**
   * From -1, green, to 1, magenta.
   * @default 0
   */
  tint?: number;
  /**
   * Lifts or sinks the black point, as a fraction of full scale.
   * @default 0
   */
  black?: number;
}

/** The corrections that are one number, and have a slider. */
export type ColourField = Exclude<keyof ColourEdit, 'levels'>;

/** How far each correction may go, in its own units. */
export const COLOUR_RANGE = {
  exposure: 2,
  contrast: 1,
  saturation: 3,
  temperature: 1,
  tint: 1,
  black: 0.25,
} as const;

const NEUTRAL: Record<ColourField, number> = {
  exposure: 0,
  contrast: 0,
  saturation: 1,
  temperature: 0,
  tint: 0,
  black: 0,
};

export const COLOUR_FIELDS = Object.keys(NEUTRAL) as ColourField[];

/**
 * The value of a correction that changes nothing.
 * @param field - The correction.
 * @returns 1 for the saturation, 0 for the others.
 */
export function neutralColour(field: ColourField): number {
  return NEUTRAL[field];
}

/**
 * The lowest value of a correction. The highest is in `COLOUR_RANGE`.
 * @param field - The correction.
 * @returns 0 for the saturation, minus the range for the others.
 */
export function lowestColour(field: ColourField): number {
  return field === 'saturation' ? 0 : -COLOUR_RANGE[field];
}

/**
 * Tells whether a correction changes nothing.
 * @param colour - The correction, if any.
 * @returns True when the picture keeps its colours.
 */
export function isNeutralColour(
  colour: ColourEdit | null | undefined,
): boolean {
  return isSameColour(colour, null);
}

/**
 * Compares two corrections, an absent field being neutral.
 * @param first - A correction, if any.
 * @param second - Another one, if any.
 * @returns True when both give the same picture.
 */
export function isSameColour(
  first: ColourEdit | null | undefined,
  second: ColourEdit | null | undefined,
): boolean {
  for (const field of COLOUR_FIELDS) {
    const value = first?.[field] ?? NEUTRAL[field];
    if (value !== (second?.[field] ?? NEUTRAL[field])) return false;
  }
  return isSameLevels(first?.levels, second?.levels);
}

/**
 * Reads a stored correction. What is unreadable is dropped, and what is out of
 * range is clamped.
 * @param value - Anything.
 * @returns The correction, or undefined when it changes nothing.
 */
export function readColour(value: unknown): ColourEdit | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const colour: ColourEdit = {};
  const levels = readLevels(raw.levels);
  if (levels) colour.levels = levels;
  for (const field of COLOUR_FIELDS) {
    const given = raw[field];
    if (typeof given !== 'number' || !Number.isFinite(given)) continue;
    const kept = Math.min(
      COLOUR_RANGE[field],
      Math.max(lowestColour(field), given),
    );
    if (kept !== NEUTRAL[field]) colour[field] = kept;
  }
  return isNeutralColour(colour) ? undefined : colour;
}

/** `out = matrix · in + offset`, on sRGB channels from 0 to 255. */
export interface ColourTransform {
  /** Three rows, applied first. */
  matrix: [red: Triple, green: Triple, blue: Triple];
  /** Added afterwards, per channel. */
  offset: Triple;
}

/**
 * Compiles a correction: the levels stretch the channels, warmth, tint and
 * exposure scale them, saturation pulls them from their luminance, contrast
 * pivots about the middle grey, and the black point lifts the result.
 * @param colour - The correction, if any.
 * @returns The transform, or null when nothing changes.
 */
export function compileColour(
  colour: ColourEdit | null | undefined,
): ColourTransform | null {
  if (!colour || isNeutralColour(colour)) return null;
  const { exposure = 0, contrast = 0, saturation = 1 } = colour;
  const { temperature = 0, tint = 0, black = 0 } = colour;
  const { levels: { low, high } = NEUTRAL_LEVELS } = colour;
  const slope = 2 ** contrast;
  const gain = 2 ** exposure;
  const gains: Triple = [
    (gain * (1 + TRIM * temperature)) / (high[0] - low[0]),
    (gain * (1 - TRIM * tint)) / (high[1] - low[1]),
    (gain * (1 - TRIM * temperature)) / (high[2] - low[2]),
  ];

  function weight(row: 0 | 1 | 2, column: 0 | 1 | 2): number {
    const own = row === column ? saturation : 0;
    return slope * gains[column] * (own + (1 - saturation) * LUMA[column]);
  }

  const shift = MIDDLE_GREY * (1 - slope) + black * FULL_SCALE;
  // What the low ends give is taken off, so that they become 0.
  function offset([red, green, blue]: Triple): number {
    const lowest = red * low[0] + green * low[1] + blue * low[2];
    return shift - lowest * FULL_SCALE;
  }

  const matrix: ColourTransform['matrix'] = [
    [weight(0, 0), weight(0, 1), weight(0, 2)],
    [weight(1, 0), weight(1, 1), weight(1, 2)],
    [weight(2, 0), weight(2, 1), weight(2, 2)],
  ];
  const [red, green, blue] = matrix;
  return { matrix, offset: [offset(red), offset(green), offset(blue)] };
}

/**
 * Writes a transform for an SVG `feColorMatrix`. Its filter needs
 * `color-interpolation-filters="sRGB"`: the default is linear, and would apply
 * these numbers to other values.
 * @param transform - The compiled correction.
 * @returns The `values` attribute.
 */
export function colourMatrixValues(transform: ColourTransform): string {
  const rows = transform.matrix.map((row, index) => [
    ...row,
    0,
    (transform.offset[index] ?? 0) / FULL_SCALE,
  ]);
  rows.push([0, 0, 0, 1, 0]);
  return rows
    .map((row) => row.map((value) => Math.round(value * 1e6) / 1e6).join(' '))
    .join('  ');
}

/**
 * Corrects pixels in place.
 * @param pixels - Red, green, blue and alpha, as a canvas gives them. The array
 * rounds and clamps what is written.
 * @param transform - The compiled correction.
 */
export function applyColour(
  pixels: Uint8ClampedArray,
  transform: ColourTransform,
): void {
  const [[rr, rg, rb], [gr, gg, gb], [br, bg, bb]] = transform.matrix;
  const [redOffset, greenOffset, blueOffset] = transform.offset;
  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i] ?? 0;
    const green = pixels[i + 1] ?? 0;
    const blue = pixels[i + 2] ?? 0;
    pixels[i] = rr * red + rg * green + rb * blue + redOffset;
    pixels[i + 1] = gr * red + gg * green + gb * blue + greenOffset;
    pixels[i + 2] = br * red + bg * green + bb * blue + blueOffset;
  }
}
