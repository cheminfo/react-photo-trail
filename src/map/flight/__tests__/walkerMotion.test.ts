import { expect, test } from 'vitest';

import { RAMP_MS, advanceWalker, walkerVelocity } from '../walkerMotion.ts';

const FRAME_MS = 1000 / 60;
const CRUISE = 0.3;

test('from rest, the walker comes up to speed in a second and a half', () => {
  let velocity = 0;
  let elapsed = 0;
  while (velocity < CRUISE) {
    velocity = walkerVelocity(velocity, CRUISE, 1e9, FRAME_MS);
    elapsed += FRAME_MS;
  }

  expect(elapsed).toBeCloseTo(RAMP_MS, -2);
  // A slower speed asked for is eased into as well.
  expect(walkerVelocity(CRUISE, CRUISE / 4, 1e9, FRAME_MS)).toBeCloseTo(
    CRUISE - (CRUISE / 4 / RAMP_MS) * FRAME_MS,
    12,
  );
});

test('it slows down onto a photo and stops right on it', () => {
  const state = { distance: 0, velocity: CRUISE, nextStop: 0 };
  const stops = [{ distance: 1000 }, { distance: 1500 }];
  let reached = -1;
  let frames = 0;
  let lastVelocity = 0;
  while (reached === -1 && frames < 10_000) {
    lastVelocity = state.velocity;
    reached = advanceWalker(state, stops, 2000, CRUISE, FRAME_MS);
    frames++;

    expect(state.distance).toBeLessThanOrEqual(1000);
  }

  expect(reached).toBe(0);
  expect(state).toStrictEqual({ distance: 1000, velocity: 0, nextStop: 1 });
  // It came in at a crawl, not at full speed.
  expect(lastVelocity).toBeLessThan(CRUISE / 10);
  // And it was not slowed down for long: braking from full speed takes as
  // long as gathering it.
  expect(frames * FRAME_MS).toBeLessThan(1000 / CRUISE + RAMP_MS);
});

test('it comes to rest at the end of the flight, never past it', () => {
  const state = { distance: 1900, velocity: CRUISE, nextStop: 0 };
  let frames = 0;
  while (state.distance < 2000 && frames < 10_000) {
    expect(advanceWalker(state, [], 2000, CRUISE, FRAME_MS)).toBe(-1);

    frames++;
  }

  expect(state.distance).toBe(2000);
  expect(frames).toBeLessThan(200);
});
