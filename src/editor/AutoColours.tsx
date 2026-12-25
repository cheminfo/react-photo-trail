import { useLayoutEffect, useMemo, useRef } from 'react';

import { AUTO_COLOURS, autoColour } from '../edit/autoColour.ts';
import type { ColourEdit } from '../edit/colour.ts';
import { applyColour, compileColour, isSameColour } from '../edit/colour.ts';
import { countBands } from '../edit/histogram.ts';

import type { PhotoEditorLabels } from './labels.ts';

interface AutoColoursProps {
  /** A small copy of the photo, before its colours are corrected. */
  sample: ImageData | null;
  /** @default No correction */
  colour?: ColourEdit;
  labels: PhotoEditorLabels;
  onPick: (colour: ColourEdit | undefined) => void;
}

interface Offer {
  name: keyof PhotoEditorLabels['autos'];
  /** @default No correction */
  colour?: ColourEdit;
}

/**
 * The photo as it is, and with each automatic correction. The one that is
 * pressed replaces every correction, and the sliders refine it. A correction
 * that would change nothing is disabled.
 * @param props - The photo and its correction.
 * @returns A row of small photos.
 */
export function AutoColours(props: AutoColoursProps) {
  const { sample, colour, labels, onPick } = props;
  const offers = useMemo(() => offersFor(sample), [sample]);
  return (
    <div
      className="photo-editor__autos"
      role="group"
      aria-label={labels.autoColours}
    >
      {offers.map(({ name, colour: offered }) => {
        const isUseful = sample !== null && (name === 'original' || offered);
        return (
          <button
            key={name}
            type="button"
            disabled={!isUseful}
            aria-pressed={Boolean(isUseful) && isSameColour(offered, colour)}
            onClick={() => onPick(offered)}
          >
            <SamplePhoto sample={sample} colour={offered} />
            {labels.autos[name]}
          </button>
        );
      })}
    </div>
  );
}

interface SamplePhotoProps {
  sample: ImageData | null;
  /** @default No correction */
  colour?: ColourEdit;
}

function SamplePhoto({ sample, colour }: SamplePhotoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !sample) return;
    const { data, width, height } = sample;
    const corrected = new ImageData(new Uint8ClampedArray(data), width, height);
    const transform = compileColour(colour);
    if (transform) applyColour(corrected.data, transform);
    canvas.width = width;
    canvas.height = height;
    context.putImageData(corrected, 0, 0);
  }, [sample, colour]);
  return <canvas ref={canvasRef} aria-hidden="true" />;
}

function offersFor(sample: ImageData | null): Offer[] {
  const bands = sample ? countBands(sample.data) : null;
  const offers: Offer[] = [{ name: 'original' }];
  for (const auto of AUTO_COLOURS) {
    offers.push({
      name: auto,
      colour: bands ? autoColour(auto, bands) : undefined,
    });
  }
  return offers;
}
