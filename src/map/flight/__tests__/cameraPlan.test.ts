import { expect, test } from 'vitest';

import { metersToLatDegrees, metersToLngDegrees } from '../../../geo/geo.ts';
import type { CameraPlan, PlanInput } from '../cameraPlan.ts';
import { planCamera } from '../cameraPlan.ts';
import { shotAt } from '../cameraShot.ts';
import type { FlightPath } from '../flightPath.ts';
import { flightSpeed } from '../flightPath.ts';
import type { ViewFrame } from '../planGeometry.ts';

import {
  LANDSCAPE,
  PORTRAIT,
  TALL_PANEL,
  trackOf,
  walkerOnScreen,
} from './planFixtures.ts';

// A climb in switchbacks: legs 100 m up the slope, swinging 76 m across it.
const SWITCHBACKS = trackOf(
  Array.from(
    { length: 51 },
    (_, step) => [(step % 2) * 76, step * 100] as const,
  ),
);
// A road winding 400 m either side of its line, a bend every 600 m.
const WINDING = trackOf(
  Array.from(
    { length: 401 },
    (_, step) =>
      [step * 25, 400 * Math.sin((step * 25 * 2 * Math.PI) / 1200)] as const,
  ),
);
// Three kilometres out, and back 50 m beside the way out.
const OUT_AND_BACK = trackOf([
  ...Array.from({ length: 31 }, (_, step) => [0, step * 100] as const),
  ...Array.from({ length: 31 }, (_, step) => [50, 3000 - step * 100] as const),
]);
const TRACKS = [SWITCHBACKS, WINDING, OUT_AND_BACK];
const FRAME_S = 1 / 60;

function plan(
  path: FlightPath,
  frame: ViewFrame,
  options: Partial<PlanInput> = {},
): { plan: CameraPlan; speed: number } {
  const speed = flightSpeed(path.length) * (options.speed ?? 1);
  return {
    speed,
    plan: planCamera({
      path,
      profile: null,
      ground: null,
      exaggeration: 1,
      scale: 1,
      frame,
      ...options,
      speed,
    }),
  };
}

// Calls back on every frame of a flight at 60 frames a second.
function eachFrame(
  path: FlightPath,
  speed: number,
  callback: (distance: number) => void,
): void {
  for (let distance = 0; distance <= path.length; distance += speed * FRAME_S) {
    callback(distance);
  }
}

const NOWHERE = [Number.NaN, Number.NaN] as const;

test('the walker never leaves the middle 40% of the screen', () => {
  for (const { path } of TRACKS) {
    for (const frame of [LANDSCAPE, PORTRAIT, TALL_PANEL]) {
      for (const speed of [1, 4]) {
        const course = plan(path, frame, { speed });
        let worst = 0;
        eachFrame(path, course.speed, (distance) => {
          const { x, y } = walkerOnScreen(course.plan, path, frame, distance);
          const { box } = frame;
          worst = Math.max(
            worst,
            box.left - x,
            x - box.right,
            box.top - y,
            y - box.bottom,
          );
        });

        // Less than a pixel on a full HD screen.
        expect(worst).toBeLessThan(0.001);
      }
    }
  }
});

test('above the centre of the map, the box still lets the camera glide', () => {
  expect(TALL_PANEL.box.bottom).toBeLessThan(TALL_PANEL.centerY);

  for (const { path } of [SWITCHBACKS, WINDING]) {
    const { plan: course, speed } = plan(path, TALL_PANEL);
    const camera = motion(course, path.length, speed);
    const walker = motion(walkerPlan(path), path.length, speed);

    expect(camera.acceleration).toBeLessThan(walker.acceleration / 20);
  }
});

test('the switchbacks never turn the camera off the line of the climb', () => {
  const { plan: course } = plan(SWITCHBACKS.path, LANDSCAPE);
  const { length } = SWITCHBACKS.path;
  for (let distance = 1000; distance <= length - 1000; distance += 50) {
    const { bearing } = shotAt(course, distance);

    expect(Math.abs(bearing)).toBeLessThan(5);
  }
});

test('the camera turns slowly and eases into and out of every turn', () => {
  for (const { path } of [WINDING, OUT_AND_BACK]) {
    const { plan: course, speed } = plan(path, LANDSCAPE);
    let fastest = 0;
    let sharpest = 0;
    let previous = shotAt(course, 0).bearing;
    let previousRate = Number.NaN;
    eachFrame(path, speed, (distance) => {
      const { bearing } = shotAt(course, distance);
      const rate = (bearing - previous) / FRAME_S;
      fastest = Math.max(fastest, Math.abs(rate));
      if (distance > 0 && !Number.isNaN(previousRate)) {
        sharpest = Math.max(sharpest, Math.abs(rate - previousRate) / FRAME_S);
      }
      if (distance > 0) previousRate = rate;
      previous = bearing;
    });

    // Turning round at the far end of the out and back takes ten seconds.
    expect(fastest).toBeLessThan(20);
    expect(sharpest).toBeLessThan(5);
  }
});

test('the point looked at glides over the bends the walker swings through', () => {
  const { plan: course, speed } = plan(WINDING.path, LANDSCAPE);
  const camera = motion(course, WINDING.path.length, speed);
  const walker = motion(walkerPlan(WINDING.path), WINDING.path.length, speed);

  expect(camera.acceleration).toBeLessThan(walker.acceleration / 20);
});

test('the camera never jerks: its acceleration changes as smoothly as it moves', () => {
  for (const { path } of TRACKS) {
    for (const frame of [LANDSCAPE, PORTRAIT, TALL_PANEL]) {
      const { plan: course, speed } = plan(path, frame);
      const { acceleration, jerk } = motion(course, path.length, speed);

      // A kink would change the acceleration within one frame: 60 a second.
      expect(jerk).toBeLessThan(8 * Math.max(acceleration, 1));
    }
  }
});

test('the camera rises ahead of a ridge, clears it, and comes down after', () => {
  const { path } = trackOf(
    Array.from({ length: 81 }, (_, step) => [0, step * 100] as const),
  );
  const { plan: course, speed } = plan(path, LANDSCAPE, {
    ground: ridge,
  });
  let lowest = Number.POSITIVE_INFINITY;
  let steepest = 0;
  let previous = shotAt(course, 0).pitch;
  eachFrame(path, speed, (distance) => {
    const shot = shotAt(course, distance);
    const radians = (shot.bearing * Math.PI) / 180;
    const back = shot.range * Math.sin((shot.pitch * Math.PI) / 180);
    const cameraLat = shot.lat - metersToLatDegrees(back * Math.cos(radians));
    const altitude =
      shot.elevation + shot.range * Math.cos((shot.pitch * Math.PI) / 180);
    lowest = Math.min(lowest, altitude - ridge(cameraLat));
    steepest = Math.max(steepest, Math.abs(shot.pitch - previous) / FRAME_S);
    previous = shot.pitch;
  });

  expect(lowest).toBeGreaterThan(149);
  // Over the ridge it looks down from higher up; far from it, from behind.
  expect(shotAt(course, 2600).pitch).toBeLessThan(55);
  expect(shotAt(course, 7000).pitch).toBeCloseTo(63.43, 1);
  expect(steepest).toBeLessThan(15);
});

// The largest acceleration and jerk of the point looked at, at 60 frames a second.
function motion(course: CameraPlan, length: number, speed: number) {
  const positions: Array<[number, number]> = [];
  for (let distance = 0; distance <= length; distance += speed * FRAME_S) {
    const { lat, lng } = shotAt(course, distance);
    positions.push([
      lng / metersToLngDegrees(1, 46.5),
      lat / metersToLatDegrees(1),
    ]);
  }
  let acceleration = 0;
  let jerk = 0;
  let previous: [number, number] | null = null;
  for (let index = 1; index < positions.length - 1; index++) {
    const [x0, y0] = positions[index - 1] ?? NOWHERE;
    const [x1, y1] = positions[index] ?? NOWHERE;
    const [x2, y2] = positions[index + 1] ?? NOWHERE;
    const here: [number, number] = [
      (x0 + x2 - 2 * x1) / (FRAME_S * FRAME_S),
      (y0 + y2 - 2 * y1) / (FRAME_S * FRAME_S),
    ];
    acceleration = Math.max(acceleration, Math.hypot(...here));
    if (previous) {
      jerk = Math.max(
        jerk,
        Math.hypot(here[0] - previous[0], here[1] - previous[1]) / FRAME_S,
      );
    }
    previous = here;
  }
  return { acceleration, jerk };
}

const walkerPlans = new WeakMap<FlightPath, CameraPlan>();

// The walker itself, as a course read the same way as the camera's.
function walkerPlan(path: FlightPath): CameraPlan {
  let course = walkerPlans.get(path);
  if (!course) {
    const step = 5;
    const count = Math.floor(path.length / step) + 1;
    const lat = new Float64Array(count);
    const lng = new Float64Array(count);
    for (let index = 0; index < count; index++) {
      const point = trackPointAt(path, index * step);
      lat[index] = point.lat;
      lng[index] = point.lng;
    }
    const zeros = new Float64Array(count);
    course = {
      step,
      lat,
      lng,
      elevation: zeros,
      grounded: false,
      bearing: zeros,
      range: zeros,
      pitch: zeros,
    };
    walkerPlans.set(path, course);
  }
  return course;
}

function ridge(lat: number) {
  const north = (lat - 46.5) / metersToLatDegrees(1);
  return north > 1900 && north < 2100 ? 900 : 0;
}

function trackPointAt(path: FlightPath, distance: number) {
  let index = 0;
  while (
    index < path.distances.length - 2 &&
    (path.distances[index + 1] ?? 0) < distance
  ) {
    index++;
  }
  const from = path.points[index] ?? { lat: 0, lng: 0 };
  const to = path.points[index + 1] ?? from;
  const span = (path.distances[index + 1] ?? 0) - (path.distances[index] ?? 0);
  const t = span > 0 ? (distance - (path.distances[index] ?? 0)) / span : 0;
  return {
    lat: from.lat + t * (to.lat - from.lat),
    lng: from.lng + t * (to.lng - from.lng),
  };
}
