import mlcontour from 'maplibre-contour';
import type { StyleSpecification } from 'maplibre-gl';

import type { TopoTheme } from './palette.ts';
import { TOPO_COLOR_THEME } from './palette.ts';
import { buildWorldTopoStyle } from './style.ts';
import { CONTOUR_THRESHOLDS, DEM_MAX_ZOOM } from './terrainConfig.ts';

type DemSource = InstanceType<typeof mlcontour.DemSource>;

/** What the topographic map needs from the site showing it. */
export interface CreateTopoStyleOptions {
  /**
   * The site's MapLibre, on which the contour lines are registered. Passed
   * rather than imported, so any MapLibre version works.
   */
  maplibre: Parameters<DemSource['setupMaplibre']>[0];
  /**
   * `{z}/{x}/{y}` template of terrarium elevation tiles, with its origin: the
   * tiles are read by a worker, which cannot resolve a relative address.
   */
  demTilesUrl: string;
  /**
   * Credit of the map data, for a source whose own TileJSON is not shown.
   * @default undefined
   */
  attribution?: string;
}

/**
 * Prepares the topographic map: Swiss cartography, shaded relief and contour
 * lines for the whole world. Nothing is registered or fetched before the
 * first style is asked for.
 * @param options - The site's MapLibre and elevation tiles.
 * @returns The style of a theme, in color by default. The same object is
 * returned every time, since MapLibre reloads a style whose identity changes.
 */
export function createTopoStyle(
  options: CreateTopoStyleOptions,
): (theme?: TopoTheme) => StyleSpecification {
  const { maplibre, demTilesUrl, attribution } = options;
  const styles = new Map<string, StyleSpecification>();
  // One reader for every theme: switching theme costs no terrain work.
  let demSource: DemSource | undefined;

  return (theme = TOPO_COLOR_THEME) => {
    const cached = styles.get(theme.name);
    if (cached) return cached;
    if (!demSource) {
      demSource = new mlcontour.DemSource({
        url: demTilesUrl,
        encoding: 'terrarium',
        maxzoom: DEM_MAX_ZOOM,
        worker: true,
        cacheSize: 100,
        timeoutMs: 10_000,
      });
      demSource.setupMaplibre(maplibre);
    }
    const style = buildWorldTopoStyle({
      theme,
      attribution,
      demTilesUrl: demSource.sharedDemProtocolUrl,
      contourTilesUrl: demSource.contourProtocolUrl({
        thresholds: CONTOUR_THRESHOLDS,
        contourLayer: 'contours',
        elevationKey: 'ele',
        levelKey: 'level',
        // One elevation zoom below the contour tile keeps the neighbour
        // fetches down and lets 20 m contours be drawn from the z12 terrain.
        overzoom: 1,
      }),
    });
    styles.set(theme.name, style);
    return style;
  };
}
