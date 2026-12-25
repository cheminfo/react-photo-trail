import type { Map as MapInstance } from 'maplibre-gl';
import { LngLat, MercatorCoordinate } from 'maplibre-gl';
import { expect, test } from 'vitest';

import { metersToLatDegrees } from '../../../geo/geo.ts';
import { rangeForZoom, viewCourse, zoomForRange } from '../cameraRig.ts';
import type { CameraShot } from '../cameraShot.ts';

const CAMERA_TO_CENTER_PX = 1200;

test('the zoom for a camera range is the one MapLibre computes', () => {
  // A camera 1000 m south of and 500 m above a point at 1000 m.
  const target = new LngLat(7.9, 46.5);
  const camera = new LngLat(7.9, 46.5 - 1000 / 111_195);
  const from = MercatorCoordinate.fromLngLat(camera, 1500);
  const to = MercatorCoordinate.fromLngLat(target, 1000);
  const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  // calculateCameraOptionsFromTo: scaleZoom(cameraToCenterDistance / distance / tileSize).
  const expected = Math.log2(CAMERA_TO_CENTER_PX / distance / 512);

  expect(
    zoomForRange(Math.hypot(1000, 500), 46.5, CAMERA_TO_CENTER_PX),
  ).toBeCloseTo(expected, 3);
});

test('the range for a zoom undoes the zoom for a range', () => {
  const zoom = zoomForRange(2345, 46.5, CAMERA_TO_CENTER_PX);

  expect(rangeForZoom(zoom, 46.5, CAMERA_TO_CENTER_PX)).toBeCloseTo(2345, 6);
});

// A map looking north at a point at some height, from 1118 m away.
function mapAt(elevation: number): MapInstance {
  const zoom = zoomForRange(Math.hypot(1000, 500), 46.5, cameraToCenter());
  return {
    getCenter: () => ({ lat: 46.5, lng: 7.9 }),
    getBearing: () => 0,
    getPitch: () => (Math.atan2(1000, 500) * 180) / Math.PI,
    getZoom: () => zoom,
    getCenterElevation: () => elevation,
    getVerticalFieldOfView: () => 36.87,
    getContainer: () => ({ clientHeight: 800 }),
  } as unknown as MapInstance;
}

function cameraToCenter(): number {
  return (0.5 / Math.tan((36.87 * Math.PI) / 360)) * 800;
}

// Where the camera of a shot looking north stands: metres north and up.
function cameraOf(shot: CameraShot): [number, number] {
  const tilt = (shot.pitch * Math.PI) / 180;
  return [
    (shot.lat - 46.5) / metersToLatDegrees(1) - shot.range * Math.sin(tilt),
    shot.elevation + shot.range * Math.cos(tilt),
  ];
}

test('a view glided from looks at the planned height, from the same camera', () => {
  const view = viewAt(1000, 1100);

  expect(view.elevation).toBe(1100);
  expect(view.range).toBeLessThan(Math.hypot(1000, 500));

  const [north, up] = cameraOf(view);

  expect(north).toBeCloseTo(-1000, 6);
  expect(up).toBeCloseTo(1500, 6);
});

test('a view from below the planned height is cut away from', () => {
  // The terrain had not loaded: the map looked at sea level, 1000 m too low.
  expect(viewCourse(mapAt(0), 1000)).toBeNull();
});

function viewAt(ground: number, elevation: number): CameraShot {
  const course = viewCourse(mapAt(ground), elevation);
  if (!course) throw new Error('no view of the course');
  return course(0);
}
