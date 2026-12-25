import type { AutoColour } from '../edit/autoColour.ts';
import type { ColourField } from '../edit/colour.ts';
import type { OrientationChange } from '../edit/orientation.ts';

/** The turns that have a button. */
export type EditorTurn = Exclude<OrientationChange, 'rotate-180'>;

export interface PhotoEditorLabels {
  title: string;
  turns: Record<EditorTurn, string>;
  straighten: string;
  colours: Record<ColourField, string>;
  /** Names the row of the corrections worked out from the photo. */
  autoColours: string;
  autos: Record<'original' | AutoColour, string>;
  /** Names the button that puts a slider back, from the name of the slider. */
  resetSlider: (label: string) => string;
  hint: string;
  /** Names the size of the result, in pixels. */
  size: string;
  histogram: string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
  /** Takes every change off the draft. */
  reset: string;
  /** Goes back to the photo as it was taken, at once. */
  revert: string;
  cancel: string;
  save: string;
  saving: string;
  loadError: string;
}

export const EDITOR_LABELS_EN: PhotoEditorLabels = {
  title: 'Edit the photo',
  turns: {
    'rotate-left': 'Turn a quarter anticlockwise',
    'rotate-right': 'Turn a quarter clockwise',
    'flip-horizontal': 'Mirror left to right',
    'flip-vertical': 'Mirror top to bottom',
  },
  straighten: 'Straighten',
  colours: {
    exposure: 'Exposure',
    contrast: 'Contrast',
    saturation: 'Saturation',
    temperature: 'Warmth',
    tint: 'Tint',
    black: 'Black point',
  },
  autoColours: 'Automatic colours',
  autos: {
    original: 'Original',
    faded: 'Faded print',
    white: 'White balance',
    contrast: 'Auto contrast',
    grey: 'Black and white',
  },
  resetSlider: (label) => `Reset “${label}”`,
  hint: 'Drag on the photo to crop it.',
  size: 'Size of the photo',
  histogram: 'Histogram',
  zoomIn: 'Zoom in (+)',
  zoomOut: 'Zoom out (−)',
  fit: 'Fit the window (0)',
  reset: 'Reset',
  revert: 'Revert to the original',
  cancel: 'Cancel',
  save: 'Save',
  saving: 'Saving…',
  loadError: 'The photo cannot be loaded.',
};

export const EDITOR_LABELS_FR: PhotoEditorLabels = {
  title: 'Retoucher la photo',
  turns: {
    'rotate-left': 'Tourner à gauche',
    'rotate-right': 'Tourner à droite',
    'flip-horizontal': 'Retourner en miroir',
    'flip-vertical': 'Retourner de haut en bas',
  },
  straighten: 'Redresser',
  colours: {
    exposure: 'Exposition',
    contrast: 'Contraste',
    saturation: 'Saturation',
    temperature: 'Chaleur',
    tint: 'Teinte',
    black: 'Point noir',
  },
  autoColours: 'Couleurs automatiques',
  autos: {
    original: 'Original',
    faded: 'Tirage passé',
    white: 'Balance des blancs',
    contrast: 'Contraste auto',
    grey: 'Noir et blanc',
  },
  resetSlider: (label) => `Remettre « ${label} » à zéro`,
  hint: 'Glissez sur la photo pour la recadrer.',
  size: 'Taille de la photo',
  histogram: 'Histogramme',
  zoomIn: 'Agrandir (+)',
  zoomOut: 'Réduire (−)',
  fit: 'Ajuster à la fenêtre (0)',
  reset: 'Revenir à l’original',
  revert: 'Rétablir la photo d’origine',
  cancel: 'Annuler',
  save: 'Enregistrer',
  saving: 'Enregistrement…',
  loadError: 'La photo ne peut pas être chargée.',
};
