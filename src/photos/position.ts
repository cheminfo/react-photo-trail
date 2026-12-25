/** Degrees north and east. */
export interface Position {
  lat: number;
  lon: number;
}

/**
 * Asks the device where it is.
 * @returns The position, or null when the device does not give it.
 */
export async function getDevicePosition(): Promise<Position | null> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(roundPosition(coords.latitude, coords.longitude)),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 20_000 },
    );
  });
}

/**
 * Rounds a position to about ten metres.
 * @param lat - Degrees north.
 * @param lon - Degrees east.
 * @returns The position with four decimals.
 */
export function roundPosition(lat: number, lon: number): Position {
  return { lat: round(lat), lon: round(lon) };
}

function round(degrees: number): number {
  return Math.round(degrees * 10_000) / 10_000;
}
