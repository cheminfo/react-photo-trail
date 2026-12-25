import { useEffect, useMemo, useRef } from 'react';

import type { ColourTransform } from '../edit/colour.ts';
import { applyColour } from '../edit/colour.ts';
import {
  bandPath,
  countBands,
  interiorPeak,
  sampleSize,
} from '../edit/histogram.ts';

interface HistogramProps {
  image: HTMLImageElement | null;
  transform: ColourTransform | null;
  label: string;
}

const INKS = ['#ff5b5b', '#4ade80', '#60a5fa'];
const CHART = { width: 256, height: 96 };

/**
 * The red, green and blue of the photo as it is corrected.
 * @param props - The photo and its correction.
 * @param props.image - The photo, once loaded.
 * @param props.transform - The correction.
 * @param props.label - Its name, for a screen reader.
 * @returns The chart, empty when the pixels cannot be read.
 */
export function Histogram(props: HistogramProps) {
  const { image, transform, label } = props;
  const chartRef = useRef<HTMLCanvasElement>(null);
  const sample = useMemo(() => (image ? readSample(image) : null), [image]);

  useEffect(() => {
    const context = chartRef.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, CHART.width, CHART.height);
    if (!sample) return;
    // A correction is written over the pixels it reads.
    const pixels = transform ? new Uint8ClampedArray(sample) : sample;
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

function readSample(image: HTMLImageElement): Uint8ClampedArray | null {
  const { naturalWidth, naturalHeight } = image;
  const size = sampleSize({ width: naturalWidth, height: naturalHeight });
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, size.width, size.height);
  try {
    return context.getImageData(0, 0, size.width, size.height).data;
  } catch {
    // The pixels of a photo from another site cannot be read.
    return null;
  }
}
