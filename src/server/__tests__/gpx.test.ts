import { expect, test } from 'vitest';

import {
  buildGpx,
  finalize,
  parseGpx,
  parseGpxSegments,
} from '../../server.ts';

const SAMPLE = `<?xml version="1.0"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>Sample</name>
    <trkseg>
      <trkpt lat="46.5" lon="6.6"><ele>372</ele><time>2024-01-01T08:00:00Z</time></trkpt>
      <trkpt lat="46.6" lon="6.7"><ele>475</ele><time>2024-01-01T09:00:00Z</time></trkpt>
    </trkseg>
  </trk>
</gpx>`;

test('parseGpx reads track points', () => {
  const result = parseGpx(SAMPLE);

  expect(result.name).toBe('Sample');
  expect(result.points).toHaveLength(2);
  expect(result.segments).toHaveLength(1);
  expect(result.points[0]).toStrictEqual({
    lat: 46.5,
    lng: 6.6,
    ele: 372,
    time: '2024-01-01T08:00:00Z',
  });
});

test('parseGpx returns empty for non-gpx input', () => {
  expect(parseGpx('<root/>').points).toStrictEqual([]);
});

test('buildGpx round-trips through parseGpx', () => {
  const original = parseGpx(SAMPLE);
  const xml = buildGpx({
    name: 'Round trip',
    segments: original.segments,
    waypoints: original.waypoints,
    points: original.points,
  });
  const reparsed = parseGpx(xml);

  expect(reparsed.points).toStrictEqual(original.points);
  expect(reparsed.segments).toStrictEqual(original.segments);
});

test('parseGpx preserves multiple <trkseg>', () => {
  const xml = `<?xml version="1.0"?>
  <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
    <trk>
      <name>Multi-seg</name>
      <trkseg>
        <trkpt lat="46" lon="6"><ele>100</ele></trkpt>
        <trkpt lat="46.001" lon="6.001"><ele>110</ele></trkpt>
      </trkseg>
      <trkseg>
        <trkpt lat="47" lon="7"><ele>200</ele></trkpt>
        <trkpt lat="47.001" lon="7.001"><ele>210</ele></trkpt>
      </trkseg>
    </trk>
  </gpx>`;
  const result = parseGpx(xml);

  expect(result.segments).toHaveLength(2);
  expect(result.segments[0]).toHaveLength(2);
  expect(result.segments[1]).toHaveLength(2);
  expect(result.points).toHaveLength(4);
});

test('parseGpx reads <wpt> as waypoints', () => {
  const xml = `<?xml version="1.0"?>
  <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
    <wpt lat="46" lon="6"><name>Hut</name><ele>2000</ele></wpt>
    <trk><trkseg><trkpt lat="46.1" lon="6.1"/></trkseg></trk>
  </gpx>`;
  const result = parseGpx(xml);

  expect(result.waypoints).toStrictEqual([
    { lat: 46, lng: 6, ele: 2000, name: 'Hut' },
  ]);
  expect(result.segments).toHaveLength(1);
});

test('buildGpx writes one <trkseg> per segment and one <wpt> per waypoint', () => {
  const xml = buildGpx({
    name: 'Multi',
    segments: [
      [
        { lat: 1, lng: 2 },
        { lat: 3, lng: 4 },
      ],
      [
        { lat: 5, lng: 6 },
        { lat: 7, lng: 8 },
      ],
    ],
    waypoints: [{ name: 'Hut', lat: 9, lng: 10, ele: 2000 }],
    points: [],
  });

  expect(xml.match(/<trkseg>/g) ?? []).toHaveLength(2);
  expect(xml.match(/<wpt /g) ?? []).toHaveLength(1);
  expect(xml).toContain('<name>Hut</name>');
  // The namespace is an identifier, not an address: https would be another one.
  expect(xml).toContain(' xmlns="http://www.topografix.com/GPX/1/1"');
});

test('buildGpx embeds the date and activity when provided', () => {
  const track = {
    name: 'Tour',
    segments: [
      [
        { lat: 1, lng: 2 },
        { lat: 3, lng: 4 },
      ],
    ],
    waypoints: [],
    points: [],
  };
  const xml = buildGpx(track, {
    recordedAt: '2026-02-14',
    activityType: 'ski',
  });

  expect(xml).toContain('<time>2026-02-14T00:00:00Z</time>');
  expect(xml).toContain('<type>ski</type>');
  // <metadata> must precede <trk>, <type> must precede <trkseg>.
  expect(xml.indexOf('<metadata>')).toBeLessThan(xml.indexOf('<trk>'));
  expect(xml.indexOf('<type>')).toBeLessThan(xml.indexOf('<trkseg>'));
  // Still parseable after the round-trip.
  expect(parseGpx(xml).points).toHaveLength(2);

  const plain = buildGpx(track, { activityType: 'unknown' });

  expect(plain).not.toContain('<metadata>');
  expect(plain).not.toContain('<type>');
});

test('parseGpx falls back to <rte>', () => {
  const xml = `<?xml version="1.0"?>
  <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
    <rte>
      <name>Route</name>
      <rtept lat="1" lon="2"><ele>10</ele></rtept>
      <rtept lat="3" lon="4"><ele>20</ele></rtept>
    </rte>
  </gpx>`;
  const result = parseGpx(xml);

  expect(result.points).toHaveLength(2);
  expect(result.segments).toHaveLength(1);
  expect(result.points[0]).toStrictEqual({ lat: 1, lng: 2, ele: 10 });
});

test('parseGpx reads a waypoint type and buildGpx writes it back', () => {
  const xml = `<?xml version="1.0"?>
  <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
    <wpt lat="46.5" lon="6.5"><name>Cabane d'Orny</name><type>stop</type></wpt>
    <wpt lat="46.6" lon="6.6"><name>Spring</name></wpt>
    <trk><trkseg>
      <trkpt lat="46" lon="6"/>
      <trkpt lat="46.001" lon="6.001"/>
    </trkseg></trk>
  </gpx>`;
  const parsed = parseGpx(xml);

  expect(parsed.waypoints).toStrictEqual([
    { lat: 46.5, lng: 6.5, name: "Cabane d'Orny", type: 'stop' },
    { lat: 46.6, lng: 6.6, name: 'Spring' },
  ]);
  expect(parseGpx(buildGpx(parsed)).waypoints).toStrictEqual(parsed.waypoints);
});

test('parseGpx reads <metadata><time> as the document time', () => {
  const xml = `<?xml version="1.0"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><time>2024-09-15T00:00:00Z</time></metadata>
  <trk><trkseg>
    <trkpt lat="46.5" lon="6.6"><ele>372</ele></trkpt>
    <trkpt lat="46.6" lon="6.7"><ele>475</ele></trkpt>
  </trkseg></trk>
</gpx>`;
  const parsed = parseGpx(xml);

  expect(parsed.time).toBe('2024-09-15T00:00:00Z');
  expect(parsed.points[0]?.time).toBeUndefined();
});

test('parseGpx dates a drawn route from its metadata, not from placeholder times', () => {
  // The swisstopo app stamps every point of a drawn route with the Unix epoch.
  const xml = `<gpx version="1.1">
  <metadata><time>2025-11-05T15:30:15+01:00</time></metadata>
  <trk><trkseg>
    <trkpt lat="46.5" lon="6.6"><time>1970-01-01T00:00:00Z</time></trkpt>
    <trkpt lat="46.6" lon="6.7"><time>1970-01-01T00:00:00Z</time></trkpt>
  </trkseg></trk>
</gpx>`;
  const parsed = parseGpx(xml);

  expect(parsed.time).toBe('2025-11-05T15:30:15+01:00');
  expect(parsed.points).toStrictEqual([
    { lat: 46.5, lng: 6.6 },
    { lat: 46.6, lng: 6.7 },
  ]);
});

test('parseGpxSegments reads the segments of every track', () => {
  const xml = `<gpx version="1.1">
  <trk><trkseg><trkpt lat="1" lon="2"/></trkseg><trkseg/></trk>
  <trk><trkseg><trkpt lat="3" lon="4"><ele>5</ele></trkpt></trkseg></trk>
</gpx>`;

  expect(parseGpxSegments(xml)).toStrictEqual([
    [{ lat: 1, lng: 2 }],
    [{ lat: 3, lng: 4, ele: 5 }],
  ]);
  expect(parseGpxSegments('')).toStrictEqual([]);
});

test('buildGpx names the program that wrote the file', () => {
  const track = finalize({ segments: [[{ lat: 1, lng: 2 }]], waypoints: [] });

  expect(buildGpx(track, { creator: 'mine' })).toContain(
    '<gpx version="1.1" creator="mine" ',
  );
});
