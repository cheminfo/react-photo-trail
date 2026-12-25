import type { Map as MapInstance } from 'maplibre-gl';
import { useCallback, useEffect, useRef } from 'react';

import type { LatLng } from '../../geo/geo.ts';

import type { CameraPlan } from './cameraPlan.ts';
import { planCamera } from './cameraPlan.ts';
import type { CameraRig } from './cameraRig.ts';
import { courseNow, readViewFrame, viewCourse } from './cameraRig.ts';
import { shotAt } from './cameraShot.ts';
import type { ElevationProfile } from './elevationProfile.ts';
import type { FlightPath } from './flightPath.ts';
import { flightSpeed } from './flightPath.ts';
import type { GroundSampler } from './loadGround.ts';

/** Where a new course glides on from: the old course, the map's view, or nowhere. */
export type GlideFrom = 'course' | 'view' | 'none';

/** The camera's course for a flight, and what plans it. */
export interface CameraCourseControl {
  rig: { readonly current: CameraRig };
  /** Plans the course again, for the flight as it is now, and glides onto it. */
  replan: (map: MapInstance, from: GlideFrom) => CameraPlan;
  /**
   * Loads the relief around the track, once; `onLoaded` is told when it
   * arrives, so a flight under way can be planned again over it.
   */
  prepareGround: (onLoaded: () => void) => void;
  /** Drops the course: the flight is over. */
  clear: () => void;
}

export interface CameraCourseOptions {
  path: FlightPath;
  /** The elevation of the track, when it is known. */
  profile: ElevationProfile | null;
  /** How many times the relief of the map is raised. */
  exaggeration: number;
  /** Where the walker is, and the speed chosen, as the frame loop keeps them. */
  flight: { readonly current: { distance: number; speed: number } };
  /**
   * Loads the relief around the track, usually with `loadGround`. Declared
   * outside the component: a new function plans the course again.
   */
  loadRelief: (
    points: readonly LatLng[],
    signal: AbortSignal,
  ) => Promise<GroundSampler>;
  /**
   * Finds what covers the bottom of the map, such as the controls of the
   * flight: the walker is kept above it. Declared outside the component.
   * @default Nothing covers the map
   */
  findPanel?: (map: MapInstance) => Element | null;
}

/**
 * Plans the camera's course for a flight along a track.
 * @param options - The track, and where the flight is.
 * @returns The course and its controls.
 */
export function useCameraCourse(
  options: CameraCourseOptions,
): CameraCourseControl {
  const { path, profile, exaggeration, flight } = options;
  const { loadRelief, findPanel } = options;
  const rig = useRef<CameraRig>({ plan: null, glide: null, zoom: 0, scale: 1 });
  const ground = useRef<{
    path: FlightPath;
    sampler: GroundSampler | null;
  } | null>(null);
  const loading = useRef<AbortController | null>(null);

  const replan = useCallback(
    (map: MapInstance, from: GlideFrom) => {
      const camera = rig.current;
      const { distance, speed } = flight.current;
      // A course whose height is unknown is no place to glide from.
      const glideFrom =
        from === 'course' && camera.plan?.grounded ? courseNow(camera) : null;
      const plan = planCamera({
        path,
        profile,
        ground: ground.current?.path === path ? ground.current.sampler : null,
        exaggeration,
        scale: camera.scale,
        speed: flightSpeed(path.length) * speed,
        frame: readViewFrame(map, findPanel?.(map)),
      });
      const height = plan.grounded
        ? shotAt(plan, distance).elevation
        : map.getCenterElevation();
      const start =
        from === 'none' ? null : (glideFrom ?? viewCourse(map, height));
      camera.plan = plan;
      camera.glide = start ? { from: start, elapsed: 0 } : null;
      return plan;
    },
    [path, profile, exaggeration, flight, findPanel],
  );

  const prepareGround = useCallback(
    (onLoaded: () => void) => {
      if (ground.current?.path === path || loading.current) return;
      const controller = new AbortController();
      loading.current = controller;
      loadRelief(path.points, controller.signal)
        .then((sampler) => {
          ground.current = { path, sampler };
          onLoaded();
        })
        .catch(() => {
          // Without it the camera keeps its height above the walker.
          ground.current = { path, sampler: null };
        })
        .finally(() => {
          if (loading.current === controller) loading.current = null;
        });
    },
    [path, loadRelief],
  );

  useEffect(
    () => () => {
      loading.current?.abort();
      loading.current = null;
    },
    [path],
  );

  const clear = useCallback(() => {
    rig.current.plan = null;
    rig.current.glide = null;
  }, []);

  return { rig, replan, prepareGround, clear };
}
