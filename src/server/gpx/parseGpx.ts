import { XMLParser } from 'fast-xml-parser';

import { finalize } from './trackSegments.ts';
import type { ParsedTrack, TrackPoint, Waypoint } from './types.ts';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseAttributeValue: true,
  trimValues: true,
});

type XmlNode = Record<string, unknown>;

/**
 * Parse a GPX XML string into a list of segments and waypoints.
 * @param xml - Raw GPX XML.
 * @returns The first track with points, or else the first route, plus every
 * `<wpt>`. Returns empty arrays when the document has no usable points.
 */
export function parseGpx(xml: string): ParsedTrack {
  const gpx = readDocument(xml);
  const metadata = gpx.metadata as XmlNode | undefined;
  const time = readTimeValue(metadata?.time);
  const waypoints: Waypoint[] = [];
  for (const raw of toArray<RawWaypoint>(gpx.wpt)) {
    const waypoint = readWaypoint(raw);
    if (waypoint) waypoints.push(waypoint);
  }

  for (const track of toArray<XmlNode>(gpx.trk)) {
    const segments = readSegments(track);
    if (segments.length > 0) {
      return finalize({ name: readName(track), time, segments, waypoints });
    }
  }
  for (const route of toArray<XmlNode>(gpx.rte)) {
    const points = readPoints(route.rtept);
    if (points.length > 0) {
      const segments = [points];
      return finalize({ name: readName(route), time, segments, waypoints });
    }
  }
  return finalize({ time, segments: [], waypoints });
}

/**
 * Read every recorded segment of a GPX file, whichever track it is in.
 * @param xml - Raw GPX XML.
 * @returns The segments that hold at least one point, in document order.
 */
export function parseGpxSegments(xml: string): TrackPoint[][] {
  return toArray<XmlNode>(readDocument(xml).trk).flatMap(readSegments);
}

function readDocument(xml: string): XmlNode {
  const document = parser.parse(xml) as XmlNode;
  return (document.gpx || {}) as XmlNode;
}

function readName(node: XmlNode): string | undefined {
  return typeof node.name === 'string' ? node.name : undefined;
}

function readSegments(track: XmlNode): TrackPoint[][] {
  const segments: TrackPoint[][] = [];
  for (const segment of toArray<XmlNode>(track.trkseg)) {
    const points = readPoints(segment.trkpt);
    if (points.length > 0) segments.push(points);
  }
  return segments;
}

function readPoints(value: unknown): TrackPoint[] {
  const points: TrackPoint[] = [];
  for (const raw of toArray<RawPoint>(value)) {
    const point = readPoint(raw);
    if (point) points.push(point);
  }
  return points;
}

function toArray<T>(value: unknown): T[] {
  if (value === undefined || value === null) return [];
  return (Array.isArray(value) ? value : [value]) as T[];
}

interface RawPoint {
  lat?: number | string;
  lon?: number | string;
  ele?: number | string;
  time?: string;
}

interface RawWaypoint extends RawPoint {
  name?: unknown;
  type?: unknown;
}

/**
 * Timestamps at or before this are placeholders rather than recordings: the
 * swisstopo app stamps every point of a *drawn* route with the Unix epoch,
 * and GPS itself only starts in 1980. Kept, such a time hides the real date
 * and fakes a zero-length recording.
 */
const EARLIEST_REAL_TIME = Date.UTC(1990, 0, 1);

/**
 * Read an XML text node that is meant to hold a timestamp.
 * @param value - The parsed node value; the XML parser may hand back a
 *   number for a numeric-looking value.
 * @returns The trimmed text, or `undefined` when the node is absent, empty,
 *   unparseable, or a placeholder older than {@link EARLIEST_REAL_TIME}.
 */
export function readTimeValue(value: unknown): string | undefined {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string') return undefined;
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed) || parsed < EARLIEST_REAL_TIME) return undefined;
  return trimmed;
}

function readPoint(raw: RawPoint): TrackPoint | undefined {
  const lat = Number(raw.lat);
  const lng = Number(raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  const point: TrackPoint = { lat, lng };
  if (raw.ele !== undefined) {
    const ele = Number(raw.ele);
    if (Number.isFinite(ele)) point.ele = ele;
  }
  const time = readTimeValue(raw.time);
  if (time !== undefined) point.time = time;
  return point;
}

function readWaypoint(raw: RawWaypoint): Waypoint | undefined {
  const point = readPoint(raw);
  if (!point) return undefined;
  const waypoint: Waypoint = { lat: point.lat, lng: point.lng };
  if (point.ele !== undefined) waypoint.ele = point.ele;
  if (typeof raw.name === 'string' && raw.name.trim() !== '') {
    waypoint.name = raw.name;
  }
  if (typeof raw.type === 'string' && raw.type.trim() !== '') {
    waypoint.type = raw.type;
  }
  return waypoint;
}
