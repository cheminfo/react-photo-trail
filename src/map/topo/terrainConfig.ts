/** Credit of the terrarium elevation tiles. */
export const DEM_ATTRIBUTION =
  'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen (AWS)</a>';

/**
 * Zoom of the deepest DEM tile requested. Terrarium data is ~26 m/pixel there
 * at alpine latitudes, enough for 20 m contours, and it caps how many terrain
 * tiles an offline region needs.
 */
export const DEM_MAX_ZOOM = 12;

/** Zoom below which no contour tile is generated. */
export const CONTOUR_MIN_ZOOM = 10;

/** Highest zoom a contour tile is generated for; higher zooms reuse it. */
export const CONTOUR_MAX_ZOOM = 15;

/**
 * Elevation between two neighbouring contour lines, per zoom level. Minor
 * lines are drawn thin, major ones (every fifth) thicker and labelled — the
 * 100 m / 500 m split swisstopo uses on its 1:50 000 sheets.
 */
export const CONTOUR_THRESHOLDS: Record<number, [number, number]> = {
  10: [200, 1000],
  11: [100, 500],
  13: [20, 100],
};
