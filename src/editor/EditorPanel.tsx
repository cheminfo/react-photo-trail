import type { ReactNode } from 'react';

import type { ColourField } from '../edit/colour.ts';
import {
  COLOUR_FIELDS,
  COLOUR_RANGE,
  lowestColour,
  neutralColour,
} from '../edit/colour.ts';
import type { PixelSize } from '../edit/geometry.ts';
import { MAX_STRAIGHTEN_DEGREES } from '../edit/geometry.ts';
import type { PhotoEdit } from '../edit/photoEdit.ts';

import { SliderRow } from './SliderRow.tsx';
import type { EditorTurn, PhotoEditorLabels } from './labels.ts';

interface EditorPanelProps {
  edit: PhotoEdit;
  /** The photo this edit gives, in pixels. */
  result: PixelSize;
  labels: PhotoEditorLabels;
  isBusy: boolean;
  onTurn: (change: EditorTurn) => void;
  onStraighten: (degrees: number) => void;
  onColour: (field: ColourField, value: number) => void;
  /** The histogram and the automatic colours, above the sliders. */
  children: ReactNode;
}

const TURNS: ReadonlyArray<[change: EditorTurn, glyph: string]> = [
  ['rotate-left', '↺'],
  ['rotate-right', '↻'],
  ['flip-horizontal', '⇅'],
  ['flip-vertical', '⇅'],
];

/**
 * The turns, the angle and the colours.
 * @param props - The edit, and what changes it.
 * @returns The panel.
 */
export function EditorPanel(props: EditorPanelProps) {
  const { edit, result, labels, isBusy, children } = props;
  const { onTurn, onStraighten, onColour } = props;
  return (
    <fieldset className="photo-editor__panel" disabled={isBusy}>
      <div className="photo-editor__turns">
        {TURNS.map(([change, glyph]) => (
          <button
            key={change}
            type="button"
            aria-label={labels.turns[change]}
            title={labels.turns[change]}
            onClick={() => onTurn(change)}
          >
            <span className={`photo-editor__glyph--${change}`}>{glyph}</span>
          </button>
        ))}
        <output aria-label={labels.size}>
          {result.width} × {result.height}
        </output>
      </div>
      <p>{labels.hint}</p>
      {children}
      <SliderRow
        label={labels.straighten}
        resetLabel={labels.resetSlider(labels.straighten)}
        low={-MAX_STRAIGHTEN_DEGREES}
        high={MAX_STRAIGHTEN_DEGREES}
        step={0.1}
        neutral={0}
        unit="°"
        value={edit.straighten ?? 0}
        onChange={onStraighten}
      />
      {COLOUR_FIELDS.map((field) => (
        <SliderRow
          key={field}
          label={labels.colours[field]}
          resetLabel={labels.resetSlider(labels.colours[field])}
          low={lowestColour(field)}
          high={COLOUR_RANGE[field]}
          step={field === 'black' ? 0.001 : 0.01}
          neutral={neutralColour(field)}
          value={edit.colour?.[field] ?? neutralColour(field)}
          onChange={(value) => onColour(field, value)}
        />
      ))}
    </fieldset>
  );
}
