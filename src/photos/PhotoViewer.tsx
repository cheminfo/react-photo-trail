import type { MouseEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { ViewerBar } from './ViewerBar.tsx';
import type { PhotoViewerLabels } from './labels.ts';
import { usePictureFrame } from './usePictureFrame.ts';
import { usePictureZoom } from './usePictureZoom.ts';
import { SLIDE_MS, useSlideshow } from './useSlideshow.ts';
import { useViewerKeys } from './useViewerKeys.ts';

export interface ViewerPhoto {
  /** Tells the photos of a list apart. */
  key: string;
  src: string;
  alt: string;
  /** @default Nothing next to the number of the photo */
  caption?: ReactNode;
}

export interface PhotoViewerProps {
  photos: readonly ViewerPhoto[];
  /** What the photos show, for a screen reader. */
  title: string;
  /** The photo on screen; null while the viewer is closed. */
  index: number | null;
  onIndex: (index: number | null) => void;
  /** @default VIEWER_LABELS_EN */
  labels?: PhotoViewerLabels;
  /**
   * Whether the first photo comes after the last one.
   * @default false
   */
  isEndless?: boolean;
  /**
   * Whether the viewer opens with the slideshow playing.
   * @default false
   */
  autoPlay?: boolean;
  /**
   * How long each photo stays in the slideshow, in milliseconds.
   * @default 4000
   */
  slideMs?: number;
}

/**
 * One photo at a time, over the whole page. The arrow keys go from one to the
 * next, space plays them as a slideshow, the wheel or two fingers zoom, and
 * Escape or a click beside the photo closes. Needs `styles/photos.css`.
 * @param props - The photos, and the one shown.
 * @returns The viewer, or nothing while it is closed.
 */
export function PhotoViewer(props: PhotoViewerProps) {
  const { index, photos } = props;
  const photo = index === null ? undefined : photos[index];
  if (index === null || !photo) return null;
  return createPortal(
    <OpenViewer {...props} index={index} photo={photo} />,
    document.body,
  );
}

function OpenViewer(
  props: PhotoViewerProps & { index: number; photo: ViewerPhoto },
) {
  const { photos, photo, title, index, onIndex, labels } = props;
  const { isEndless = false, autoPlay = false, slideMs = SLIDE_MS } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const pictureKey = photo.key;
  const { frame, room, measure } = usePictureFrame({
    stage,
    image,
    pictureKey,
  });
  const zoom = usePictureZoom({ stage, frame, room, pictureKey });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function neighbour(step: number): number | null {
    const next = index + step;
    if (next >= 0 && next < photos.length) return next;
    if (!isEndless || photos.length < 2) return null;
    return (next + photos.length) % photos.length;
  }
  const previous = neighbour(-1);
  const next = neighbour(1);

  function show(position: number | null) {
    if (position === null) return;
    setIsPlaying(false);
    onIndex(position);
  }
  function close() {
    onIndex(null);
  }

  useSlideshow(isPlaying, slideMs, () => {
    if (next === null) setIsPlaying(false);
    else onIndex(next);
  });
  useViewerKeys({
    onPrevious: () => show(previous),
    onNext: () => show(next),
    onPlay: () => setIsPlaying((wasPlaying) => !wasPlaying),
  });

  // Fetched now, so that the next photo never makes one wait.
  const nextSource = next === null ? undefined : photos[next]?.src;
  useEffect(() => {
    if (nextSource) new Image().src = nextSource;
  }, [nextSource]);

  function closeBeside(event: MouseEvent<HTMLElement>) {
    if (zoom.isZoomed) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - frame.left;
    const y = event.clientY - box.top - frame.top;
    const isInside = x >= 0 && x <= frame.width && y >= 0 && y <= frame.height;
    if (!isInside) close();
  }

  const state = zoom.isPanning ? 'panning' : zoom.isZoomed ? 'zoomed' : 'whole';
  return (
    <dialog
      ref={dialogRef}
      className="photo-viewer"
      aria-label={title}
      onClose={close}
    >
      <div ref={setStage} className="photo-viewer__stage" onClick={closeBeside}>
        <img
          key={photo.key}
          ref={setImage}
          className={`photo-viewer__photo photo-viewer__photo--${state}`}
          style={zoom.isZoomed ? { ...zoom.placed } : undefined}
          src={photo.src}
          alt={photo.alt}
          draggable={false}
          onLoad={measure}
          onPointerDown={zoom.onPointerDown}
          onDoubleClick={zoom.reset}
        />
      </div>
      {isPlaying ? (
        <div
          key={index}
          className="photo-viewer__countdown"
          style={{ animationDuration: `${slideMs}ms` }}
        />
      ) : null}
      <ViewerBar
        labels={labels}
        position={index + 1}
        count={photos.length}
        caption={photo.caption}
        isPlaying={isPlaying}
        onPlay={() => setIsPlaying(!isPlaying)}
        onPrevious={previous === null ? null : () => show(previous)}
        onNext={next === null ? null : () => show(next)}
        onClose={close}
      />
    </dialog>
  );
}
