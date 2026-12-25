import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import type { GarminConnect } from 'garmin-connect';

import type { GarminClient, GarminCredentials } from './garminSession.ts';
import { openGarmin, wrapGarmin } from './garminSession.ts';

/**
 * Signs in to Garmin Connect. The tokens are kept, because Garmin limits how
 * often one may sign in with the password.
 *
 * An error may carry the request, and so the password: log its message only.
 * @param credentials - The Garmin account.
 * @param tokenDirectory - Where the tokens are kept.
 * @returns What reads the activities of the account.
 */
export async function connectToGarmin(
  credentials: GarminCredentials,
  tokenDirectory: string,
): Promise<GarminClient> {
  const { username, password } = credentials;
  if (!username || !password) throw new Error('Garmin credentials missing');
  const garmin = await openGarmin(credentials);
  if (!(await isSessionRestored(garmin, tokenDirectory))) {
    await garmin.login(username, password);
    mkdirSync(tokenDirectory, { recursive: true, mode: 0o700 });
    garmin.exportTokenToFile(tokenDirectory);
  }
  return wrapGarmin(garmin);
}

async function isSessionRestored(
  garmin: GarminConnect,
  tokenDirectory: string,
): Promise<boolean> {
  for (const name of ['oauth1_token.json', 'oauth2_token.json']) {
    if (!existsSync(join(tokenDirectory, name))) return false;
  }
  try {
    garmin.loadTokenByFile(tokenDirectory);
    await garmin.getUserSettings();
    return true;
  } catch {
    return false;
  }
}
