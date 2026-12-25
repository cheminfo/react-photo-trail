import type { Map as MapInstance } from 'maplibre-gl';

import type { MapView } from './cameraRig.ts';

const BOARDING_MS = 2500;
/** The longest the flight waits, at the start, for the map to finish loading. */
const TAKE_OFF_WAIT_MS = 3000;

/**
 * Flies the camera to where the flight starts, then calls `onBoarded` once the
 * map there has loaded — its terrain above all, without which the ground reads
 * as sea level — or after a few seconds, whichever comes first.
 * @param map - The map.
 * @param view - The first view of the flight.
 * @param onBoarded - Called once, when the flight may take off.
 */
export function board(
  map: MapInstance,
  view: MapView,
  onBoarded: () => void,
): void {
  map.flyTo({
    ...view,
    duration: BOARDING_MS,
    essential: true,
  });
  // A move cut short by this flight, such as the tilt of a map turning 3D, is
  // not the end of the boarding.
  const arrived = () => {
    if (map.isMoving()) {
      void map.once('moveend', arrived);
      return;
    }
    let done = false;
    const takeOff = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      onBoarded();
    };
    const timer = setTimeout(takeOff, TAKE_OFF_WAIT_MS);
    void map.once('idle', takeOff);
  };
  void map.once('moveend', arrived);
}
