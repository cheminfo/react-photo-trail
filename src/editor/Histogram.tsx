import { useEffect, useRef } from 'react';

import type { ColourTransform } from '../edit/colour.ts';
import { applyColour } from '../edit/colour.ts';
import { bandPath, countBands, interiorPeak } from '../edit/histogram.ts';

interface HistogramProps {
  /** A small copy of the photo, before its colours are corrected. */
  sample: ImageData | null;
  transform: ColourTransform | null;
  label: string;
}

const INKS = ['#ff5b5b', '#4ade80', '#60a5fa'];
const CHART = { width: 256, height: 96 };

/**
 * The red, green and blue of the photo as it is corrected.
 * @param props - The photo and its correction.
 * @param props.sample - A small copy of the photo.
 * @param props.transform - The correction.
 * @param props.label - Its name, for a screen reader.
 * @returns The chart, empty when the pixels cannot be read.
 */
export function Histogram(props: HistogramProps) {
  const { sample, transform, label } = props;
  const chartRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = chartRef.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, CHART.width, CHART.height);
    if (!sample) return;
    // A correction is written over the pixels it reads.
    const pixels = transform ? new Uint8ClampedArray(sample.data) : sample.data;
    if (transform) applyColour(pixels, transform);
    const bands = countBands(pixels);
    const peak = interiorPeak(bands);
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = 0.55;
    for (const [channel, band] of bands.entries()) {
      context.fillStyle = INKS[channel] ?? '#fff';
      context.beginPath();
      for (const [x, y] of bandPath(band, peak, CHART)) context.lineTo(x, y);
      context.closePath();
      context.fill();
    }
    context.restore();
  }, [sample, transform]);

  return (
    <canvas
      ref={chartRef}
      className="photo-editor__histogram"
      role="img"
      aria-label={label}
      {...CHART}
    />
  );
}
