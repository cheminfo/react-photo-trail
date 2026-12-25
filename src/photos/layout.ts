export interface TileBox<T> {
  item: T;
  /** In pixels. */
  width: number;
  /** In pixels. */
  height: number;
}

export interface JustifyOptions {
  /**
   * The height a row aims at, in pixels.
   * @default 220
   */
  targetHeight?: number;
  /**
   * The space between two photos, in pixels.
   * @default 4
   */
  gap?: number;
  /**
   * Whether the last row fills the width too. Its photos may then be taller than
   * all the others.
   * @default false
   */
  fillLastRow?: boolean;
}

/** The mean shape of a photo, landscapes being more common. */
export const MEAN_ASPECT = 1.23;

// A row closes on the photo that would make it too low, so it always holds a
// little more than its width divided by the mean photo.
const OVERPACK = 1.12;

/**
 * Holds the shape of a photo to what a row can show: a panorama would be a line.
 * @param aspect - The width divided by the height.
 * @returns A value between 0.3 and 4.
 */
export function tileAspect(aspect: number): number {
  return Math.max(0.3, Math.min(4, aspect));
}

/**
 * Packs items into rows that fill the width to the pixel. Only the height
 * varies, from one row to the next.
 *
 * Run it on a month or a folder rather than on a whole library: it blocks the
 * page for as long as it takes.
 * @param items - What to lay out, in order.
 * @param aspectOf - Gives the width of an item divided by its height.
 * @param containerWidth - The width to fill, in pixels.
 * @param options - How the rows look.
 * @returns The rows.
 */
export function justify<T>(
  items: readonly T[],
  aspectOf: (item: T) => number,
  containerWidth: number,
  options: JustifyOptions = {},
): Array<Array<TileBox<T>>> {
  const { targetHeight = 220, gap = 4, fillLastRow = false } = options;
  if (items.length === 0 || containerWidth <= 0) return [];
  const aspects = items.map(aspectOf);
  const rows: Array<Array<TileBox<T>>> = [];
  let from = 0;
  while (from < items.length) {
    let sum = 0;
    let to = from;
    let available = containerWidth;
    let isFull = false;
    while (to < items.length && !isFull) {
      sum += aspects[to] ?? 0;
      available = containerWidth - gap * (to - from);
      to++;
      isFull = available / sum < targetHeight;
    }
    const stretched = sum > 0 ? available / sum : targetHeight;
    const isStretched = to < items.length || fillLastRow;
    const height = isStretched ? stretched : Math.min(targetHeight, stretched);
    rows.push(placeRow(items.slice(from, to), aspects.slice(from, to), height));
    from = to;
  }
  return rows;
}

/**
 * Estimates the height of photos that are not loaded yet. It errs on the high
 * side: a gap that closes is kinder than a page that grows.
 * @param count - How many photos.
 * @param containerWidth - The width to fill, in pixels.
 * @param targetHeight - The height a row aims at, in pixels.
 * @param gap - The space between two rows, in pixels.
 * @returns The height to reserve, in pixels.
 */
export function estimateHeight(
  count: number,
  containerWidth: number,
  targetHeight: number,
  gap = 0,
): number {
  if (count <= 0) return 0;
  const perRow = Math.max(
    1,
    (containerWidth / (targetHeight * MEAN_ASPECT)) * OVERPACK,
  );
  const rows = Math.ceil(count / perRow);
  return rows * targetHeight + Math.max(0, rows - 1) * gap;
}

// The edges are rounded rather than the widths, so that no row ends a few pixels
// short.
function placeRow<T>(
  items: readonly T[],
  aspects: readonly number[],
  height: number,
): Array<TileBox<T>> {
  let edge = 0;
  return items.map((item, index) => {
    const next = edge + (aspects[index] ?? 0) * height;
    const width = Math.round(next) - Math.round(edge);
    edge = next;
    return { item, width, height: Math.round(height) };
  });
}
