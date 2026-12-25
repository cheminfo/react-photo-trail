/** A position, in degrees. */
export interface LatLng {
  lat: number;
  lng: number;
}

export interface SplitPolyline {
  /** Vertices from the start up to (and including) the split point. */
  head: LatLng[];
  /** Vertices from the split point to the end, of length ~`tailMeters`. */
  tail: LatLng[];
}

/** Geographic bounding box in degrees. */
export interface Bounds {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

/** Metres per degree of latitude (constant; longitude shrinks with `cos(lat)`). */
export const METERS_PER_DEGREE_LAT = 111_320;

/**
 * Split a polyline into a leading part and a trailing part of a given length.
 * The split point is interpolated so the tail measures `tailMeters` from the
 * end, and both parts share that vertex so they join seamlessly. Used to draw
 * an off-trail spur distinctly from the trail it joins.
 * @param points - Ordered polyline vertices.
 * @param tailMeters - Desired length of the trailing part, in metres.
 * @returns The `head` and `tail`. `tail` is empty when `tailMeters` <= 0;
 *   `head` is empty when the tail covers the whole line.
 */
export function splitPolylineTail(
  points: readonly LatLng[],
  tailMeters: number,
): SplitPolyline {
  if (points.length < 2 || tailMeters <= 0) {
    return { head: [...points], tail: [] };
  }
  let accumulated = 0;
  for (let i = points.length - 1; i > 0; i--) {
    const end = points[i];
    const start = points[i - 1];
    if (!start || !end) continue;
    const segment = haversine(start, end);
    if (accumulated + segment >= tailMeters) {
      const into = segment > 0 ? (tailMeters - accumulated) / segment : 0;
      const split = {
        lat: end.lat + (start.lat - end.lat) * into,
        lng: end.lng + (start.lng - end.lng) * into,
      };
      return {
        head: [...points.slice(0, i), split],
        tail: [split, ...points.slice(i)],
      };
    }
    accumulated += segment;
  }
  return { head: [], tail: [...points] };
}

/** Nearest point of a segment (or polyline) to a target, and how far it is. */
export interface Projection {
  /** The nearest point itself. */
  point: LatLng;
  /** Distance from the target to `point`, in metres. */
  distanceMeters: number;
  /** Index of the segment holding `point` (`0` for a single segment). */
  index: number;
  /** Position of `point` along that segment, in `[0, 1]`. */
  t: number;
}

/**
 * Nearest point of the segment `a`–`b` to a target, computed in a local
 * equirectangular frame centred on the target.
 * @param target - The point to project.
 * @param a - Segment start.
 * @param b - Segment end.
 * @param metersPerDegreeLng - Longitude scale; pass it when projecting many
 *   segments against the same target to skip the per-call cosine.
 * @returns The projection, with `index` always `0`.
 */
export function projectOntoSegment(
  target: LatLng,
  a: LatLng,
  b: LatLng,
  metersPerDegreeLng = METERS_PER_DEGREE_LAT *
    Math.cos((target.lat * Math.PI) / 180),
): Projection {
  const ax = (a.lng - target.lng) * metersPerDegreeLng;
  const ay = (a.lat - target.lat) * METERS_PER_DEGREE_LAT;
  const bx = (b.lng - target.lng) * metersPerDegreeLng;
  const by = (b.lat - target.lat) * METERS_PER_DEGREE_LAT;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  let t = 0;
  if (lengthSquared > 0) {
    t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
  }
  const px = ax + t * dx;
  const py = ay + t * dy;
  return {
    point: {
      lat: a.lat + t * (b.lat - a.lat),
      lng: a.lng + t * (b.lng - a.lng),
    },
    distanceMeters: Math.hypot(px, py),
    index: 0,
    t,
  };
}

/**
 * Nearest point of a polyline to a target.
 * @param target - The point to project.
 * @param points - Polyline vertices, in order.
 * @returns The projection, or `undefined` when `points` has fewer than two
 *   vertices.
 */
export function projectOntoPolyline(
  target: LatLng,
  points: LatLng[],
): Projection | undefined {
  const metersPerDegreeLng =
    METERS_PER_DEGREE_LAT * Math.cos((target.lat * Math.PI) / 180);
  let best: Projection | undefined;
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (!start || !end) continue;
    const projection = projectOntoSegment(
      target,
      start,
      end,
      metersPerDegreeLng,
    );
    if (best === undefined || projection.distanceMeters < best.distanceMeters) {
      projection.index = i;
      best = projection;
    }
  }
  return best;
}

/**
 * Great-circle distance, in metres, between two points.
 * @param a - First point.
 * @param b - Second point.
 * @returns Distance in metres.
 */
export function haversine(a: LatLng, b: LatLng): number {
  const phi1 = (a.lat * Math.PI) / 180;
  const phi2 = (b.lat * Math.PI) / 180;
  const deltaPhi = ((b.lat - a.lat) * Math.PI) / 180;
  const deltaLambda = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDeltaPhi = Math.sin(deltaPhi / 2);
  const sinDeltaLambda = Math.sin(deltaLambda / 2);
  const h =
    sinDeltaPhi * sinDeltaPhi +
    Math.cos(phi1) * Math.cos(phi2) * sinDeltaLambda * sinDeltaLambda;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Initial great-circle bearing from one point towards another.
 * @param a - Where to look from.
 * @param b - Where to look at.
 * @returns Degrees clockwise from north, in `[0, 360)`.
 */
export function bearing(a: LatLng, b: LatLng): number {
  const phi1 = (a.lat * Math.PI) / 180;
  const phi2 = (b.lat * Math.PI) / 180;
  const deltaLambda = ((b.lng - a.lng) * Math.PI) / 180;
  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  const degrees = (Math.atan2(y, x) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

/**
 * Converts a north–south distance to a latitude delta.
 * @param meters - Distance in metres.
 * @returns The equivalent span in degrees of latitude.
 */
export function metersToLatDegrees(meters: number): number {
  return meters / METERS_PER_DEGREE_LAT;
}

/**
 * Converts an east–west distance to a longitude delta at a given latitude.
 * Longitude degrees shrink towards the poles, so the latitude is required.
 * @param meters - Distance in metres.
 * @param latitude - Latitude at which the span is measured, in degrees.
 * @returns The equivalent span in degrees of longitude.
 */
export function metersToLngDegrees(meters: number, latitude: number): number {
  return (
    meters / (METERS_PER_DEGREE_LAT * Math.cos((latitude * Math.PI) / 180))
  );
}

/**
 * Convert an angle.
 * @param degrees - The angle in degrees.
 * @returns The angle in radians.
 */
export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
