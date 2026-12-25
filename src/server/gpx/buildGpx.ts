import XMLBuilder from 'fast-xml-builder';

import type { ParsedTrack } from './types.ts';

const xmlns = 'http://www.topografix.com/GPX/1/1';

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  suppressEmptyNode: true,
});

export interface GpxBuildMetadata {
  /**
   * Track date (`YYYY-MM-DD` or full ISO datetime). Emitted as
   * `<metadata><time>`; a bare date is completed to midnight UTC.
   * @default No date
   */
  recordedAt?: string | null;
  /**
   * Activity emitted as `<trk><type>`. `unknown` (or null) is omitted.
   * @default No activity
   */
  activityType?: string | null;
  /**
   * The program that wrote the file.
   * @default 'react-photo-trail'
   */
  creator?: string;
}

/**
 * Build a minimal GPX 1.1 document from a parsed track.
 * @param track - Track to serialize.
 * @param metadata - Optional track date and activity to embed.
 * @returns A pretty-printed GPX XML string, with one `<trkseg>` per segment
 *   and one `<wpt>` per waypoint.
 */
export function buildGpx(
  track: ParsedTrack,
  metadata: GpxBuildMetadata = {},
): string {
  const trkseg = track.segments.map((segment) => ({
    trkpt: segment.map((point) => {
      const node: Record<string, unknown> = {
        '@_lat': point.lat,
        '@_lon': point.lng,
      };
      if (point.ele !== undefined) node.ele = point.ele;
      if (point.time !== undefined) node.time = point.time;
      return node;
    }),
  }));

  const wpt = track.waypoints.map((waypoint) => {
    const node: Record<string, unknown> = {
      '@_lat': waypoint.lat,
      '@_lon': waypoint.lng,
    };
    if (waypoint.ele !== undefined) node.ele = waypoint.ele;
    if (waypoint.name !== undefined) node.name = waypoint.name;
    if (waypoint.type !== undefined) node.type = waypoint.type;
    return node;
  });

  // Child order follows the GPX 1.1 schema: metadata, wpt, trk — and inside
  // <trk>: name, type, trkseg.
  const trk: Record<string, unknown> = { name: track.name ?? 'track' };
  if (metadata.activityType && metadata.activityType !== 'unknown') {
    trk.type = metadata.activityType;
  }
  trk.trkseg = trkseg.length > 0 ? trkseg : [{}];

  const gpx: Record<string, unknown> = {
    '@_version': '1.1',
    '@_creator': metadata.creator ?? 'react-photo-trail',
    '@_xmlns': xmlns,
  };
  if (metadata.recordedAt) {
    const time = metadata.recordedAt.includes('T')
      ? metadata.recordedAt
      : `${metadata.recordedAt}T00:00:00Z`;
    gpx.metadata = { time };
  }
  if (wpt.length > 0) gpx.wpt = wpt;
  gpx.trk = trk;

  return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build({ gpx })}`;
}
