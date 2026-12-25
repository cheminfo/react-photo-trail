import type { ParsedTrack, TrackPoint } from './types.ts';

/**
 * Build a fresh empty track. Useful for callers that need a known-good shape
 * before populating it.
 * @returns An empty parsed track.
 */
export function emptyTrack(): ParsedTrack {
  return finalize({ segments: [], waypoints: [] });
}

/**
 * Finalize a partially-built track by computing the flat `points` view. Use
 * this whenever segments or waypoints have been mutated outside this module.
 * @param track - A track with `segments` and `waypoints` already populated.
 * @returns The same track shape with a fresh `points` flat view.
 */
export function finalize(track: Omit<ParsedTrack, 'points'>): ParsedTrack {
  return {
    name: track.name,
    time: track.time,
    segments: track.segments,
    waypoints: track.waypoints,
    points: track.segments.flat(),
  };
}

/**
 * Default time-gap threshold (seconds) above which a `<trkseg>` is split into
 * two segments at read time. A long gap inside a segment indicates a paused
 * recording, and drawing the straight line across it produces a visible
 * "jump" on the map. 5 minutes is conservative enough that small natural
 * pauses (a quick drink, signal loss while standing still) do not split.
 */
export const DEFAULT_GAP_SPLIT_SECONDS = 300;

/**
 * Split each segment at internal points where consecutive timestamps are
 * more than `maxGapSeconds` apart. Points without timestamps are passed
 * through and never trigger a split. The flat point order and content are
 * preserved exactly — only the segment grouping changes — so flat indexes
 * (e.g. trim offsets) remain valid across the split.
 * @param track - The track to sanitise.
 * @param maxGapSeconds - Inclusive upper bound on `dt` between two
 *   consecutive points before a segment is split. Defaults to
 *   {@link DEFAULT_GAP_SPLIT_SECONDS}.
 * @returns A track whose segments have been split where appropriate.
 *   Returns the input unchanged when no gap exceeds the threshold.
 */
export function splitSegmentsOnTimeGap(
  track: ParsedTrack,
  maxGapSeconds: number = DEFAULT_GAP_SPLIT_SECONDS,
): ParsedTrack {
  let didSplit = false;
  const segments: TrackPoint[][] = [];
  for (const segment of track.segments) {
    let current: TrackPoint[] = [];
    for (let i = 0; i < segment.length; i++) {
      const point = segment[i];
      if (!point) continue;
      if (i > 0 && current.length > 0) {
        const previous = segment[i - 1];
        const dt = previous && computeTimeDeltaSeconds(previous, point);
        if (dt !== undefined && dt > maxGapSeconds) {
          segments.push(current);
          current = [];
          didSplit = true;
        }
      }
      current.push(point);
    }
    if (current.length > 0) segments.push(current);
  }
  if (!didSplit) return track;
  return finalize({
    name: track.name,
    time: track.time,
    segments,
    waypoints: track.waypoints,
  });
}

function computeTimeDeltaSeconds(
  a: TrackPoint,
  b: TrackPoint,
): number | undefined {
  if (a.time === undefined || b.time === undefined) return undefined;
  const previousTime = Date.parse(a.time);
  const currentTime = Date.parse(b.time);
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime)) {
    return undefined;
  }
  const dt = (currentTime - previousTime) / 1000;
  return dt > 0 ? dt : undefined;
}

/**
 * Slice a parsed track to keep only points whose flat index falls in
 * `[startIndex, endIndex)`. Segment boundaries are preserved: each segment
 * is independently clipped to its overlap with the kept range, and empty
 * segments are dropped. Waypoints are passed through unchanged — they are
 * not part of any segment and therefore not affected by the trim.
 * @param track - The track to slice.
 * @param startIndex - Inclusive start index in the flat `points` view.
 *   Clamped to `[0, points.length]`.
 * @param endIndex - Exclusive end index in the flat `points` view.
 *   Clamped to `[startIndex, points.length]`.
 * @returns A new parsed track restricted to the requested range. The
 *   original track is not mutated.
 */
export function sliceTrack(
  track: ParsedTrack,
  startIndex: number,
  endIndex: number,
): ParsedTrack {
  const totalPoints = track.points.length;
  const start = Math.max(0, Math.min(startIndex, totalPoints));
  const end = Math.max(start, Math.min(endIndex, totalPoints));
  if (start === 0 && end === totalPoints) {
    return track;
  }
  const segments: TrackPoint[][] = [];
  let cursor = 0;
  for (const segment of track.segments) {
    const segmentStart = cursor;
    const segmentEnd = cursor + segment.length;
    cursor = segmentEnd;
    const overlapStart = Math.max(start, segmentStart);
    const overlapEnd = Math.min(end, segmentEnd);
    if (overlapStart >= overlapEnd) continue;
    segments.push(
      segment.slice(overlapStart - segmentStart, overlapEnd - segmentStart),
    );
  }
  return finalize({
    name: track.name,
    time: track.time,
    segments,
    waypoints: track.waypoints,
  });
}
