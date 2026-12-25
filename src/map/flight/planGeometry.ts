/**
 * The map's camera as a pinhole: where a point near the one looked at lands
 * on screen, and how far from it the walker may be while staying in the box
 * it is kept in. Ground is measured in the camera's own frame — `right`
 * across the view, `forward` along its heading, `up` towards the sky — in
 * metres from the point looked at.
 */

/** A rectangle of the screen, as fractions of its width and height. */
export interface ScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The map's screen, as the camera plan sees it. */
export interface ViewFrame {
  /** Width over height. */
  aspect: number;
  /** Vertical field of view, in degrees. */
  fov: number;
  /** Where the point looked at shows, as a fraction of the width… */
  centerX: number;
  /** …and of the height. */
  centerY: number;
  /** Where the walker is kept. */
  box: ScreenBox;
}

/** How the camera looks at its point: from how far, and how tilted. */
export interface Lens {
  /** Metres from the camera to the point looked at. */
  range: number;
  /** Degrees from looking straight down. */
  pitch: number;
}

/**
 * A box of a given share of the width and of a free band of the height,
 * centred in both.
 * @param freeTop - Where the free band starts, as a fraction of the height.
 * @param freeBottom - Where it ends.
 * @param share - How much of each the box takes, e.g. 0.4.
 * @returns The box.
 */
export function middleBox(
  freeTop: number,
  freeBottom: number,
  share: number,
): ScreenBox {
  const margin = (1 - share) / 2;
  const band = freeBottom - freeTop;
  return {
    left: margin,
    right: 1 - margin,
    top: freeTop + band * margin,
    bottom: freeBottom - band * margin,
  };
}

/**
 * The same box, shrunk about its middle.
 * @param box - The box.
 * @param factor - What is kept of its width and height.
 * @returns The smaller box.
 */
export function shrinkBox(box: ScreenBox, factor: number): ScreenBox {
  const x = (box.left + box.right) / 2;
  const y = (box.top + box.bottom) / 2;
  const halfWidth = ((box.right - box.left) * factor) / 2;
  const halfHeight = ((box.bottom - box.top) * factor) / 2;
  return {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - halfHeight,
    bottom: y + halfHeight,
  };
}

/**
 * Where a point shows on screen.
 * @param frame - The screen.
 * @param lens - The camera.
 * @param right - Metres across the view from the point looked at.
 * @param forward - Metres along the heading.
 * @param up - Metres above it.
 * @returns Fractions of the width and height, from the top left.
 */
export function screenPosition(
  frame: ViewFrame,
  lens: Lens,
  right: number,
  forward: number,
  up: number,
): { x: number; y: number } {
  const { sin, cos, tanHalf } = angles(frame, lens);
  const depth = lens.range + forward * sin - up * cos;
  const height = forward * cos + up * sin;
  return {
    x: frame.centerX + right / (2 * frame.aspect * tanHalf * depth),
    y: frame.centerY - height / (2 * tanHalf * depth),
  };
}

/**
 * How far ahead of or behind the point looked at a point may be and still
 * show between the top and the bottom of a box.
 * @param frame - The screen.
 * @param box - The box.
 * @param lens - The camera.
 * @param up - Metres the point stands above the one looked at.
 * @returns The least and the most metres forward; the most is infinite when
 * the top of the box reaches the horizon.
 */
export function forwardRange(
  frame: ViewFrame,
  box: ScreenBox,
  lens: Lens,
  up: number,
): [number, number] {
  return [
    forwardAt(frame, lens, up, box.bottom),
    forwardAt(frame, lens, up, box.top),
  ];
}

/**
 * Where a point must be, from the one looked at, to show at a place of the
 * screen.
 * @param frame - The screen.
 * @param lens - The camera.
 * @param up - Metres the point stands above the one looked at.
 * @param x - Where it shows, as a fraction of the width…
 * @param y - …and of the height, below the horizon.
 * @returns Metres to the right and forward.
 */
export function groundOffsetAt(
  frame: ViewFrame,
  lens: Lens,
  up: number,
  x: number,
  y: number,
): [number, number] {
  const forward = forwardAt(frame, lens, up, y);
  return [
    (x - frame.centerX) * metresAcross(frame, lens, forward, up),
    forward,
  ];
}

/**
 * How far to either side of the view a point may be, at a given distance
 * along it, and still show between the left and the right of a box.
 * @param frame - The screen.
 * @param box - The box.
 * @param lens - The camera.
 * @param forward - Metres the point is ahead of the one looked at.
 * @param up - Metres it stands above it.
 * @returns The least and the most metres to the right.
 */
export function lateralRange(
  frame: ViewFrame,
  box: ScreenBox,
  lens: Lens,
  forward: number,
  up: number,
): [number, number] {
  const metresPerScreen = metresAcross(frame, lens, forward, up);
  return [
    (box.left - frame.centerX) * metresPerScreen,
    (box.right - frame.centerX) * metresPerScreen,
  ];
}

// Metres forward of the point looked at that show at a height of the screen.
function forwardAt(
  frame: ViewFrame,
  lens: Lens,
  up: number,
  y: number,
): number {
  const { sin, cos, tanHalf } = angles(frame, lens);
  // The point at `forward` shows at y when height = k · depth.
  const k = (frame.centerY - y) * 2 * tanHalf;
  const below = cos - k * sin;
  if (below <= 1e-9) return Number.POSITIVE_INFINITY;
  return (k * (lens.range - up * cos) - up * sin) / below;
}

// Metres the width of the screen spans, at a distance along the view.
function metresAcross(
  frame: ViewFrame,
  lens: Lens,
  forward: number,
  up: number,
): number {
  const { sin, cos, tanHalf } = angles(frame, lens);
  const depth = Math.max(0, lens.range + forward * sin - up * cos);
  return 2 * frame.aspect * tanHalf * depth;
}

function angles(frame: ViewFrame, lens: Lens) {
  const pitch = (lens.pitch * Math.PI) / 180;
  return {
    sin: Math.sin(pitch),
    cos: Math.cos(pitch),
    tanHalf: Math.tan((frame.fov * Math.PI) / 360),
  };
}
