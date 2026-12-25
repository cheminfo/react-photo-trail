/** The relief exaggerations offered next to the 3D toggle. */
export const TERRAIN_EXAGGERATIONS = [1, 1.5, 2] as const;

/** Pitch the map tilts to when 3D is switched on. */
export const TERRAIN_PITCH = 60;

/** Steepest tilt allowed; MapLibre's own limit is 85°. */
export const TERRAIN_MAX_PITCH = 85;

/**
 * Reads an exaggeration from a URL or storage value. Anything that is not one
 * of the offered values falls back to 1, so an old or hand-edited link still
 * opens.
 * @param raw - The stored text, or null when absent.
 * @returns One of {@link TERRAIN_EXAGGERATIONS}.
 */
export function parseExaggeration(raw: string | null): number {
  if (raw === null) return 1;
  const value = Number(raw);
  for (const allowed of TERRAIN_EXAGGERATIONS) {
    if (allowed === value) return allowed;
  }
  return 1;
}
