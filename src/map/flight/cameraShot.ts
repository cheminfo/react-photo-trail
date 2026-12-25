import type { CameraPlan } from './cameraPlan.ts';
import { sampleSeries } from './planSeries.ts';

/** One frame of the camera: what it looks at, and from where. */
export interface CameraShot {
  lat: number;
  lng: number;
  /** Height of the point looked at, in exaggerated metres. */
  elevation: number;
  /** Degrees clockwise from north; not wrapped to a turn. */
  bearing: number;
  /** Degrees from looking straight down. */
  pitch: number;
  /** Metres from the camera to the point looked at. */
  range: number;
}

/**
 * The camera on its course when the walker has flown a distance, read along
 * smooth curves through the plan's samples.
 * @param plan - The course.
 * @param distance - Metres the walker has flown.
 * @returns The shot.
 */
export function shotAt(plan: CameraPlan, distance: number): CameraShot {
  const at = plan.step > 0 ? distance / plan.step : 0;
  return {
    lat: sampleSeries(plan.lat, at),
    lng: sampleSeries(plan.lng, at),
    elevation: sampleSeries(plan.elevation, at),
    bearing: sampleSeries(plan.bearing, at),
    pitch: sampleSeries(plan.pitch, at),
    range: sampleSeries(plan.range, at),
  };
}

/**
 * A shot part of the way from one to another, turning the short way round.
 * @param from - Where the weight is 0.
 * @param to - Where it is 1.
 * @param weight - How far along, from 0 to 1.
 * @returns The shot in between.
 */
export function blendShots(
  from: CameraShot,
  to: CameraShot,
  weight: number,
): CameraShot {
  const turn = ((((to.bearing - from.bearing) % 360) + 540) % 360) - 180;
  const mix = (a: number, b: number) => a + weight * (b - a);
  return {
    lat: mix(from.lat, to.lat),
    lng: mix(from.lng, to.lng),
    elevation: mix(from.elevation, to.elevation),
    bearing: from.bearing + weight * turn,
    pitch: mix(from.pitch, to.pitch),
    range: mix(from.range, to.range),
  };
}

/**
 * Eases a glide in and out: it starts and ends at rest.
 * @param t - How far along, from 0 to 1.
 * @returns The weight, from 0 to 1.
 */
export function easeInOut(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
}
