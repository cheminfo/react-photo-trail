export interface TrackPoint {
  lat: number;
  lng: number;
  ele?: number;
  /** ISO 8601. */
  time?: string;
}

export interface Waypoint {
  /** Optional human-readable name for the waypoint. */
  name?: string;
  /**
   * GPX `<type>`: what the waypoint is. `stop` marks a planned stop, which
   * splits the track into the parts of a multi-day plan.
   */
  type?: string;
  lat: number;
  lng: number;
  ele?: number;
}

export interface ParsedTrack {
  name?: string;
  /**
   * Document-level timestamp, when the file carries one: GPX
   * `<metadata><time>`, KML `<TimeStamp>` or `<TimeSpan><begin>`. A drawn
   * route has no per-point time, so this is the only date it has.
   */
  time?: string;
  /**
   * One entry per recorded segment. A segment is a consecutive sequence of
   * points that belong together (a `<trkseg>` in GPX, a `<LineString>` /
   * `<gx:Track>` in KML). Segments must never be merged because the line
   * between the last point of one segment and the first of the next is
   * meaningless and would draw a phantom jump on the map.
   */
  segments: TrackPoint[][];
  /**
   * Named waypoints that are stored alongside the track but are not part of
   * any segment (GPX `<wpt>`, standalone KML `<Point>` placemarks).
   */
  waypoints: Waypoint[];
  /**
   * Flat view over every point across every segment, in document order. Kept
   * for callers that don't care about segment boundaries (e.g. extracting the
   * first timestamp). Equivalent to `segments.flat()`.
   */
  points: TrackPoint[];
}
