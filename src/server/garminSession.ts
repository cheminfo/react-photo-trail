import type { GarminConnect } from 'garmin-connect';

export interface GarminActivity {
  id: number;
  /** Empty when the activity has no name. */
  name: string;
  /** When it started, in UTC, ISO 8601. */
  startedAt: string;
  /** What Garmin calls the sport, such as `road_biking`. */
  type: string;
  /** False for an activity without a position, such as a home trainer. */
  hasTrack: boolean;
}

export interface GarminClient {
  /** Activities, newest first. */
  list: (start: number, limit: number) => Promise<GarminActivity[]>;
  downloadGpx: (id: number) => Promise<string>;
}

/** The pair of tokens Garmin hands out on sign-in. */
export type GarminTokens = ReturnType<GarminConnect['exportToken']>;

export interface GarminSession extends GarminClient {
  /** The current tokens: kept after a run, a refresh is not lost. */
  exportTokens: () => GarminTokens;
}

export interface GarminCredentials {
  username: string;
  password: string;
}

// The public host answers 404 on this path.
const EXPORT_URL =
  'https://connectapi.garmin.com/download-service/export/gpx/activity/';

/**
 * Signs in to Garmin Connect with a password. Garmin limits how often one may:
 * keep the tokens, and use `resumeGarminSession` from then on.
 *
 * An error may carry the request, and so the password: log its message only.
 * @param credentials - The Garmin account.
 * @returns What reads the activities of the account.
 */
export async function signInToGarmin(
  credentials: GarminCredentials,
): Promise<GarminSession> {
  const garmin = await openGarmin(credentials);
  await garmin.login(credentials.username, credentials.password);
  return wrapGarmin(garmin);
}

/**
 * Goes on with the tokens of an earlier sign-in, and checks they still work.
 * @param tokens - The tokens.
 * @returns What reads the activities of the account.
 */
export async function resumeGarminSession(
  tokens: GarminTokens,
): Promise<GarminSession> {
  const garmin = await openGarmin({ username: '', password: '' });
  garmin.loadToken(tokens.oauth1, tokens.oauth2);
  await garmin.getUserSettings();
  return wrapGarmin(garmin);
}

/**
 * Prepares a connection to Garmin, not signed in yet.
 * @param credentials - The Garmin account.
 * @returns The connection.
 */
export async function openGarmin(
  credentials: GarminCredentials,
): Promise<GarminConnect> {
  // Loaded here only, because not every site installs the package.
  const { GarminConnect: Connection } = await import('garmin-connect');
  return new Connection(credentials);
}

/**
 * Reads the activities over a connection.
 * @param garmin - A connection that is signed in.
 * @returns What reads the activities.
 */
export function wrapGarmin(garmin: GarminConnect): GarminSession {
  return {
    async list(start, limit) {
      const activities = await garmin.getActivities(start, limit);
      return activities.map((activity) => ({
        id: activity.activityId,
        name: activity.activityName?.trim() ?? '',
        startedAt: `${activity.startTimeGMT.replace(' ', 'T')}Z`,
        type: activity.activityType.typeKey,
        hasTrack: activity.hasPolyline,
      }));
    },
    async downloadGpx(id) {
      const body = await garmin.client.get<string | Buffer>(
        `${EXPORT_URL}${id}`,
        { responseType: 'text' },
      );
      return typeof body === 'string' ? body : body.toString('utf8');
    },
    exportTokens: () => garmin.exportToken(),
  };
}
