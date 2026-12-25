import { expect, test } from 'vitest';

import type { TrackPoint } from '../../server.ts';
import {
  DEFAULT_GAP_SPLIT_SECONDS,
  finalize,
  splitSegmentsOnTimeGap,
} from '../../server.ts';

function track(points: TrackPoint[]) {
  return finalize({ segments: [points], waypoints: [] });
}

function isoAt(seconds: number) {
  return new Date(Date.UTC(2024, 0, 1, 12, 0, seconds)).toISOString();
}

test('splitSegmentsOnTimeGap returns the input untouched when gaps are small', () => {
  const points: TrackPoint[] = [
    { lat: 46, lng: 6, time: isoAt(0) },
    { lat: 46.001, lng: 6, time: isoAt(30) },
    { lat: 46.002, lng: 6, time: isoAt(60) },
  ];
  const original = track(points);
  const result = splitSegmentsOnTimeGap(original);

  expect(result).toBe(original);
});

test('splitSegmentsOnTimeGap splits a segment at every gap above the threshold', () => {
  const points: TrackPoint[] = [
    { lat: 46, lng: 6, time: isoAt(0) },
    { lat: 46.001, lng: 6, time: isoAt(60) },
    // 10-minute pause — should split here
    { lat: 46.002, lng: 6, time: isoAt(60 + 600) },
    { lat: 46.003, lng: 6, time: isoAt(60 + 600 + 30) },
    // 20-minute pause — should split again
    { lat: 46.004, lng: 6, time: isoAt(60 + 600 + 30 + 1200) },
    { lat: 46.005, lng: 6, time: isoAt(60 + 600 + 30 + 1200 + 30) },
  ];
  const result = splitSegmentsOnTimeGap(track(points));

  expect(result.segments.map((segment) => segment.length)).toStrictEqual([
    2, 2, 2,
  ]);
  // Flat indexes are preserved.
  expect(result.points).toHaveLength(6);
});

test('splitSegmentsOnTimeGap respects the supplied threshold', () => {
  const points: TrackPoint[] = [
    { lat: 46, lng: 6, time: isoAt(0) },
    { lat: 46.001, lng: 6, time: isoAt(120) },
    { lat: 46.002, lng: 6, time: isoAt(150) },
  ];

  // Default 300s — single segment.
  expect(
    splitSegmentsOnTimeGap(track(points)).segments.map((s) => s.length),
  ).toStrictEqual([3]);
  // Tighter 60s — splits at the 120s gap.
  expect(
    splitSegmentsOnTimeGap(track(points), 60).segments.map((s) => s.length),
  ).toStrictEqual([1, 2]);
});

test('splitSegmentsOnTimeGap leaves untimestamped points alone', () => {
  const points: TrackPoint[] = [
    { lat: 46, lng: 6 },
    { lat: 46.001, lng: 6 },
    { lat: 46.002, lng: 6 },
  ];
  const result = splitSegmentsOnTimeGap(track(points));

  expect(result.segments).toHaveLength(1);
  expect(result.segments[0]).toHaveLength(3);
});

test('splitSegmentsOnTimeGap handles existing multi-segment tracks', () => {
  const segmentA: TrackPoint[] = [
    { lat: 46, lng: 6, time: isoAt(0) },
    { lat: 46.001, lng: 6, time: isoAt(30) },
    // 10-minute internal gap
    { lat: 46.002, lng: 6, time: isoAt(30 + 600) },
  ];
  const segmentB: TrackPoint[] = [
    { lat: 46.5, lng: 6, time: isoAt(2000) },
    { lat: 46.501, lng: 6, time: isoAt(2030) },
  ];
  const result = splitSegmentsOnTimeGap(
    finalize({ segments: [segmentA, segmentB], waypoints: [] }),
  );

  expect(result.segments.map((s) => s.length)).toStrictEqual([2, 1, 2]);
});

test('DEFAULT_GAP_SPLIT_SECONDS is 5 minutes', () => {
  expect(DEFAULT_GAP_SPLIT_SECONDS).toBe(300);
});
