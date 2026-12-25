import type { Map as MapInstance } from 'maplibre-gl';

import { metersToLatDegrees, metersToLngDegrees } from '../../geo/geo.ts';

import type { CameraPlan } from './cameraPlan.ts';
import type { CameraShot } from './cameraShot.ts';
import { blendShots, easeInOut, shotAt } from './cameraShot.ts';
import type { ViewFrame } from './planGeometry.ts';
import { middleBox } from './planGeometry.ts';

/** Where the camera is when the walker has flown a distance. */
export type CameraCourse = (distance: number) => CameraShot;

/**
 * The camera of a flight. It plays a course planned for the whole flight,
 * so nothing it does is a reaction to the frame before; when the course is
 * planned again, it glides from the old one onto the new.
 */
export interface CameraRig {
  plan: CameraPlan | null;
  /** The course glided away from, and for how long so far. */
  glide: { from: CameraCourse; elapsed: number } | null;
  /** The zoom last given to the map, which the user's own zoom is read against. */
  zoom: number;
  /** The user's zoom on the chase: 2 flies twice as far back. */
  scale: number;
}

/** What the map is asked to show. */
export interface MapView {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

/** How long a glide onto a new course takes. */
const GLIDE_MS = 1500;
/** The walker is kept in the middle 40% of the map the panel leaves free. */
const BOX_SHARE = 0.4;
/** MapLibre's world is this many pixels wide at zoom 0. */
const WORLD_TILE_PX = 512;
const EARTH_CIRCUMFERENCE_M = 2 * Math.PI * 6_371_008.8;

/**
 * Moves the camera one frame along its course.
 * @param map - The map, with its terrain on.
 * @param rig - The camera; its glide moves on.
 * @param walker - Metres the walker has flown.
 * @param elapsedMs - Time since the last frame; infinite to jump.
 */
export function aimCamera(
  map: MapInstance,
  rig: CameraRig,
  walker: number,
  elapsedMs: number,
): void {
  const { plan, glide } = rig;
  // A zoom of the user's own is under way: it sets the scale once done.
  if (!plan || userZooming(map)) return;
  let shot = shotAt(plan, walker);
  if (glide) {
    glide.elapsed += elapsedMs;
    if (glide.elapsed < GLIDE_MS) {
      shot = blendShots(
        glide.from(walker),
        shot,
        easeInOut(glide.elapsed / GLIDE_MS),
      );
    } else {
      rig.glide = null;
    }
  }
  // Held to the planned height rather than to the ground under the centre,
  // which bobs the whole view up and down over rough terrain.
  if (map.getCenterClampedToGround() === plan.grounded) {
    map.setCenterClampedToGround(!plan.grounded);
  }
  const options = cameraOptions(map, shot, plan.grounded);
  // A camera MapLibre cannot place would blank the map for good.
  if (!Number.isFinite(options.zoom + options.center[0] + options.center[1])) {
    return;
  }
  rig.zoom = options.zoom;
  map.jumpTo(options);
}

/**
 * The course the camera follows now, a glide under way included, frozen
 * where that glide has got to: a new course glides on from it.
 * @param rig - The camera.
 * @returns The course, or null before the first.
 */
export function courseNow(rig: CameraRig): CameraCourse | null {
  const { plan, glide } = rig;
  if (!plan) return null;
  if (!glide) return (distance) => shotAt(plan, distance);
  const weight = easeInOut(glide.elapsed / GLIDE_MS);
  const { from } = glide;
  return (distance) =>
    blendShots(from(distance), shotAt(plan, distance), weight);
}

/**
 * The map's camera as it is: a course that stays where it is. The point it
 * looks at is slid along the line of sight to a given height, which leaves
 * the picture as it is.
 * @param map - The map.
 * @param elevation - The height to look at, in exaggerated metres.
 * @returns The course, or null when the camera is too low for that height:
 * a view that far off is cut away from rather than glided from.
 */
export function viewCourse(
  map: MapInstance,
  elevation: number,
): CameraCourse | null {
  const center = map.getCenter();
  const bearing = map.getBearing();
  const pitch = map.getPitch();
  const range = rangeForZoom(map.getZoom(), center.lat, cameraToCenter(map));
  const tilt = (pitch * Math.PI) / 180;
  const along =
    (map.getCenterElevation() - elevation) / Math.max(Math.cos(tilt), 1e-6);
  if (range + along < range / 4) return null;
  const forward = along * Math.sin(tilt);
  const heading = (bearing * Math.PI) / 180;
  const shot: CameraShot = {
    lat: center.lat + metersToLatDegrees(forward * Math.cos(heading)),
    lng:
      center.lng + metersToLngDegrees(forward * Math.sin(heading), center.lat),
    elevation,
    bearing,
    pitch,
    range: range + along,
  };
  return () => shot;
}

/**
 * Where the flight starts from: the first shot of its course.
 * @param map - The map.
 * @param plan - The course.
 * @param from - Metres along the track the flight starts at.
 * @returns The view to fly to.
 */
export function boardingView(
  map: MapInstance,
  plan: CameraPlan,
  from: number,
): MapView {
  // The map keeps its centre on the ground until the flight takes off.
  return cameraOptions(map, shotAt(plan, from), false);
}

/**
 * The map's screen as the camera plan sees it: its shape, its lens, and the
 * box the walker is kept in — the middle of what the panel leaves free.
 * @param map - The map.
 * @param panel - What covers the bottom of the map, such as the controls of
 * the flight.
 * @returns The frame.
 */
export function readViewFrame(
  map: MapInstance,
  panel: Element | null = null,
): ViewFrame {
  const container = map.getContainer();
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const freeBottom = panel
    ? panel.getBoundingClientRect().top - container.getBoundingClientRect().top
    : height;
  const { top = 0, bottom = 0, left = 0, right = 0 } = map.getPadding();
  return {
    aspect: width / height,
    fov: map.getVerticalFieldOfView(),
    centerX: (left + (width - left - right) / 2) / width,
    centerY: (top + (height - top - bottom) / 2) / height,
    box: middleBox(
      0,
      Math.min(1, Math.max(0.3, freeBottom / height)),
      BOX_SHARE,
    ),
  };
}

/**
 * The zoom that puts the camera a distance from the point it looks at, as
 * MapLibre counts it.
 * @param range - Metres from the camera to the point.
 * @param lat - The point's latitude.
 * @param cameraToCenterPx - The camera's distance to the centre, in pixels.
 * @returns The zoom.
 */
export function zoomForRange(
  range: number,
  lat: number,
  cameraToCenterPx: number,
): number {
  const metresAround = EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180);
  return Math.log2((cameraToCenterPx * metresAround) / (range * WORLD_TILE_PX));
}

/**
 * The inverse of {@link zoomForRange}.
 * @param zoom - The zoom.
 * @param lat - The point's latitude.
 * @param cameraToCenterPx - The camera's distance to the centre, in pixels.
 * @returns Metres from the camera to the point.
 */
export function rangeForZoom(
  zoom: number,
  lat: number,
  cameraToCenterPx: number,
): number {
  const metresAround = EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180);
  return (cameraToCenterPx * metresAround) / (WORLD_TILE_PX * 2 ** zoom);
}

function cameraOptions(map: MapInstance, shot: CameraShot, grounded: boolean) {
  return {
    center: [shot.lng, shot.lat] as [number, number],
    zoom: zoomForRange(shot.range, shot.lat, cameraToCenter(map)),
    pitch: shot.pitch,
    bearing: ((shot.bearing % 360) + 360) % 360,
    ...(grounded ? { elevation: shot.elevation } : {}),
  };
}

// The camera's distance to the centre of the map, in pixels, as MapLibre sets it.
function cameraToCenter(map: MapInstance): number {
  const fov = (map.getVerticalFieldOfView() * Math.PI) / 180;
  return (0.5 / Math.tan(fov / 2)) * map.getContainer().clientHeight;
}

// Whether the user's own wheel, pinch or double click is zooming the map.
function userZooming(map: MapInstance): boolean {
  return (
    map.scrollZoom.isActive() ||
    map.touchZoomRotate.isActive() ||
    map.doubleClickZoom.isActive()
  );
}
