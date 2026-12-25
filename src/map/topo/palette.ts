/** Every color the topo layers paint with, so a theme can restate them all. */
export interface TopoPalette {
  background: string;
  forest: string;
  glacier: string;
  wetland: string;
  sand: string;
  rock: string;
  land: string;
  landCasing: string;
  pitch: string;
  urban: string;
  park: string;
  waterLow: string;
  waterHigh: string;
  waterOutline: string;
  waterwayLow: string;
  waterwayHigh: string;
  mainCasingLow: string;
  mainCasingHigh: string;
  mainFillLow: string;
  mainFillHigh: string;
  roadCasingLow: string;
  roadCasingHigh: string;
  roadFill: string;
  minorFill: string;
  path: string;
  pedestrian: string;
  rail: string;
  aerialway: string;
  ferry: string;
  building: string;
  buildingHigh: string;
  buildingCasing: string;
  boundary: string;
  contour: string;
  hillshade: string;
  text: string;
  textWater: string;
  textPark: string;
  halo: string;
}

export interface TopoTheme {
  name: string;
  colors: TopoPalette;
  /** Multiplies the shaded relief, so a flatter theme can tone it down. */
  hillshadeStrength: number;
}

/**
 * Colors sampled from the official swisstopo "lightbasemap.vt" style
 * (https://vectortiles.geo.admin.ch/styles/ch.swisstopo.lightbasemap.vt/style.json)
 * so the worldwide topo layer reads like the Swiss one across the border.
 */
const SWISSTOPO_COLORS: TopoPalette = {
  background: 'rgb(252, 252, 252)',
  forest: 'rgb(186, 210, 172)',
  glacier: 'rgb(205, 232, 244)',
  wetland: 'rgb(204, 229, 245)',
  sand: 'rgb(240, 218, 188)',
  rock: 'rgb(228, 226, 222)',
  land: 'rgb(215, 224, 209)',
  landCasing: 'rgb(186, 199, 172)',
  pitch: 'rgb(224, 234, 221)',
  urban: 'rgb(238, 238, 236)',
  park: 'rgb(171, 197, 159)',
  waterLow: 'rgb(209, 228, 240)',
  waterHigh: 'rgb(199, 224, 245)',
  waterOutline: 'rgb(133, 189, 224)',
  waterwayLow: 'rgb(138, 195, 229)',
  waterwayHigh: 'rgb(160, 205, 236)',
  mainCasingLow: 'rgb(170, 136, 30)',
  mainCasingHigh: 'rgb(139, 107, 63)',
  mainFillLow: 'rgb(255, 230, 160)',
  mainFillHigh: 'rgb(255, 224, 138)',
  roadCasingLow: 'rgb(80, 80, 80)',
  roadCasingHigh: 'rgb(90, 90, 90)',
  roadFill: 'rgb(255, 255, 255)',
  minorFill: 'rgb(243, 243, 246)',
  path: 'rgb(115, 115, 115)',
  pedestrian: 'rgb(90, 90, 90)',
  rail: 'rgb(255, 60, 60)',
  aerialway: 'rgb(60, 60, 60)',
  ferry: 'rgb(105, 187, 218)',
  building: 'rgb(206, 209, 214)',
  buildingHigh: 'rgb(188, 192, 199)',
  buildingCasing: 'rgb(166, 171, 181)',
  boundary: 'rgb(197, 148, 190)',
  contour: 'rgb(191, 138, 64)',
  hillshade: 'rgb(88, 108, 118)',
  text: 'rgb(51, 51, 51)',
  textWater: 'rgb(23, 118, 176)',
  textPark: 'rgb(94, 124, 82)',
  halo: 'rgba(255, 255, 255, 0.9)',
};

/**
 * The same map without hue, for e-ink screens. Grays are pulled apart rather
 * than converted by luminance: on a 16-level display a faithful desaturation
 * collapses forest, water and rock into the same tone, so ground cover stays
 * pale and everything that carries information — contours, roads, rail, text —
 * is pushed dark.
 */
const GRAYSCALE_COLORS: TopoPalette = {
  background: 'rgb(255, 255, 255)',
  forest: 'rgb(219, 219, 219)',
  glacier: 'rgb(252, 252, 252)',
  wetland: 'rgb(236, 236, 236)',
  sand: 'rgb(243, 243, 243)',
  rock: 'rgb(238, 238, 238)',
  land: 'rgb(245, 245, 245)',
  landCasing: 'rgb(196, 196, 196)',
  pitch: 'rgb(238, 238, 238)',
  urban: 'rgb(243, 243, 243)',
  park: 'rgb(176, 176, 176)',
  waterLow: 'rgb(229, 229, 229)',
  waterHigh: 'rgb(232, 232, 232)',
  waterOutline: 'rgb(112, 112, 112)',
  waterwayLow: 'rgb(128, 128, 128)',
  waterwayHigh: 'rgb(140, 140, 140)',
  mainCasingLow: 'rgb(30, 30, 30)',
  mainCasingHigh: 'rgb(40, 40, 40)',
  mainFillLow: 'rgb(214, 214, 214)',
  mainFillHigh: 'rgb(206, 206, 206)',
  roadCasingLow: 'rgb(55, 55, 55)',
  roadCasingHigh: 'rgb(65, 65, 65)',
  roadFill: 'rgb(255, 255, 255)',
  minorFill: 'rgb(250, 250, 250)',
  path: 'rgb(85, 85, 85)',
  pedestrian: 'rgb(65, 65, 65)',
  rail: 'rgb(15, 15, 15)',
  aerialway: 'rgb(35, 35, 35)',
  ferry: 'rgb(125, 125, 125)',
  building: 'rgb(205, 205, 205)',
  buildingHigh: 'rgb(186, 186, 186)',
  buildingCasing: 'rgb(110, 110, 110)',
  boundary: 'rgb(145, 145, 145)',
  contour: 'rgb(80, 80, 80)',
  hillshade: 'rgb(120, 120, 120)',
  text: 'rgb(0, 0, 0)',
  textWater: 'rgb(80, 80, 80)',
  textPark: 'rgb(95, 95, 95)',
  halo: 'rgba(255, 255, 255, 0.95)',
};

export const TOPO_COLOR_THEME: TopoTheme = {
  name: 'World Topo',
  colors: SWISSTOPO_COLORS,
  hillshadeStrength: 1,
};

export const TOPO_BW_THEME: TopoTheme = {
  name: 'World Topo B&W',
  colors: GRAYSCALE_COLORS,
  // A gray relief competes with the contour lines for the same ink, so it is
  // shaded more gently than the color map.
  hillshadeStrength: 0.5,
};

export const TOPO_FONTS = {
  regular: ['Noto Sans Regular'],
  bold: ['Noto Sans Bold'],
  italic: ['Noto Sans Italic'],
} as const;

/** Vector tile source id shared by every OpenFreeMap-backed layer. */
export const OMT_SOURCE = 'openmaptiles';
/** `raster-dem` source id feeding the hillshade. */
export const TERRAIN_SOURCE = 'terrain';
/** Vector source id of the client-side generated contour tiles. */
export const CONTOUR_SOURCE = 'contours';
