import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { connectToGarmin } from '../connectToGarmin.ts';
import { resumeGarminSession, signInToGarmin } from '../garminSession.ts';

const garmin = vi.hoisted(() => ({
  client: { get: vi.fn() },
  exportToken: vi.fn(),
  exportTokenToFile: vi.fn(),
  getActivities: vi.fn(),
  getUserSettings: vi.fn(),
  loadToken: vi.fn(),
  loadTokenByFile: vi.fn(),
  login: vi.fn(),
}));
vi.mock('garmin-connect', () => ({
  GarminConnect: vi.fn(function GarminConnect() {
    return garmin;
  }),
}));

const credentials = { username: 'rider', password: 'secret' };
let parent: string;

beforeEach(async () => {
  parent = await mkdtemp(join(tmpdir(), 'garmin-'));
});

afterEach(async () => {
  vi.resetAllMocks();
  await rm(parent, { recursive: true });
});

async function keepTokens() {
  await writeFile(join(parent, 'oauth1_token.json'), '{}');
  await writeFile(join(parent, 'oauth2_token.json'), '{}');
}

test('without tokens, it signs in and keeps them out of reach', async () => {
  const directory = join(parent, 'tokens');
  await connectToGarmin(credentials, directory);

  expect(garmin.login.mock.calls).toStrictEqual([['rider', 'secret']]);
  expect(garmin.exportTokenToFile.mock.calls).toStrictEqual([[directory]]);

  const { mode } = await stat(directory);

  expect(mode & 0o777).toBe(0o700);
});

test('tokens that still work spare a sign-in', async () => {
  await keepTokens();
  await connectToGarmin(credentials, parent);

  expect(garmin.loadTokenByFile.mock.calls).toStrictEqual([[parent]]);
  expect(garmin.login).not.toHaveBeenCalled();
});

test('tokens that are refused lead to a sign-in', async () => {
  await keepTokens();
  garmin.getUserSettings.mockRejectedValue(new Error('401'));
  await connectToGarmin(credentials, parent);

  expect(garmin.login).toHaveBeenCalledOnce();
});

test('activities are listed and downloaded', async () => {
  garmin.getActivities.mockResolvedValue([
    {
      activityId: 12,
      activityName: ' Morning ride ',
      startTimeGMT: '2027-06-14 05:10:00',
      activityType: { typeKey: 'road_biking' },
      hasPolyline: true,
    },
  ]);
  garmin.client.get.mockResolvedValue(Buffer.from('<gpx/>'));
  const client = await connectToGarmin(credentials, parent);

  await expect(client.list(0, 20)).resolves.toStrictEqual([
    {
      id: 12,
      name: 'Morning ride',
      startedAt: '2027-06-14T05:10:00Z',
      type: 'road_biking',
      hasTrack: true,
    },
  ]);
  expect(garmin.getActivities.mock.calls).toStrictEqual([[0, 20]]);
  await expect(client.downloadGpx(12)).resolves.toBe('<gpx/>');
});

test('a site may keep the tokens itself', async () => {
  const oauth1 = { token: 'a' };
  garmin.exportToken.mockReturnValue({ oauth1, oauth2: {} });
  const session = await signInToGarmin(credentials);

  expect(garmin.login.mock.calls).toStrictEqual([['rider', 'secret']]);

  const tokens = session.exportTokens();
  await resumeGarminSession(tokens);

  expect(garmin.loadToken.mock.calls).toStrictEqual([[oauth1, {}]]);
  expect(garmin.login).toHaveBeenCalledOnce();

  garmin.getUserSettings.mockRejectedValue(new Error('401'));

  await expect(resumeGarminSession(tokens)).rejects.toThrow('401');
});
