import type { ReactNode } from 'react';

import type { PhotoViewerLabels } from './labels.ts';
import { VIEWER_LABELS_EN } from './labels.ts';

interface ViewerBarProps {
  labels?: PhotoViewerLabels;
  position: number;
  count: number;
  caption?: ReactNode;
  isPlaying: boolean;
  onPlay: () => void;
  /** Null when there is none. */
  onPrevious: (() => void) | null;
  /** Null when there is none. */
  onNext: (() => void) | null;
  onClose: () => void;
}

const PATHS = {
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  close: 'M6 6l12 12M18 6L6 18',
} as const;

/**
 * The buttons of the viewer, and which photo it shows.
 * @param props - The photo and what the buttons do.
 * @returns The bar.
 */
export function ViewerBar(props: ViewerBarProps) {
  const { labels = VIEWER_LABELS_EN, position, count, caption } = props;
  const { isPlaying, onPlay, onPrevious, onNext, onClose } = props;
  const isSeveral = count > 1;
  return (
    <div className="photo-viewer__bar">
      {isSeveral ? (
        <>
          <BarButton
            icon="previous"
            label={labels.previous}
            onPress={onPrevious}
          />
          <BarButton
            icon={isPlaying ? 'pause' : 'play'}
            label={isPlaying ? labels.pause : labels.play}
            onPress={onPlay}
          />
          <BarButton icon="next" label={labels.next} onPress={onNext} />
        </>
      ) : null}
      <span className="photo-viewer__caption">
        {position} / {count}
        {caption ? <> · {caption}</> : null}
      </span>
      <BarButton icon="close" label={labels.close} onPress={onClose} />
    </div>
  );
}

function BarButton(props: {
  icon: keyof typeof PATHS;
  label: string;
  onPress: (() => void) | null;
}) {
  const { icon, label, onPress } = props;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={onPress === null}
      onClick={onPress ?? undefined}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path
          d={PATHS[icon]}
          fill={icon === 'play' ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
