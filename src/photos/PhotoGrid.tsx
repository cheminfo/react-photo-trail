import { useEffect, useState } from 'react';

import type { PhotoViewerProps, ViewerPhoto } from './PhotoViewer.tsx';
import { PhotoViewer } from './PhotoViewer.tsx';
import type { JustifyOptions } from './layout.ts';
import { estimateHeight, justify, tileAspect } from './layout.ts';

export interface GridPhoto extends ViewerPhoto {
  /** The size of the photo, in pixels. */
  width: number;
  /** The size of the photo, in pixels. */
  height: number;
  /**
   * A smaller version for the grid.
   * @default `src`
   */
  thumbnail?: string;
}

export interface PhotoGridProps
  extends
    JustifyOptions,
    Pick<PhotoViewerProps, 'title' | 'labels' | 'isEndless' | 'slideMs'> {
  photos: readonly GridPhoto[];
  /**
   * Names the button of a photo, from its number.
   * @default `Show photo 1`
   */
  openLabel?: (position: number) => string;
}

/**
 * Photos in rows that fill the width, opening full screen. Needs
 * `styles/photos.css`.
 * @param props - The photos, and how the rows look.
 * @returns The grid and its viewer.
 */
export function PhotoGrid(props: PhotoGridProps) {
  const { photos, title, labels, isEndless, slideMs } = props;
  const { targetHeight = 220, gap = 4, fillLastRow } = props;
  const { openLabel = (position) => `Show photo ${position}` } = props;
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  if (photos.length === 0) return null;
  const rows = justify([...photos.keys()], getAspect, width, {
    targetHeight,
    gap,
    fillLastRow,
  });

  function getAspect(position: number): number {
    const photo = photos[position];
    return photo ? tileAspect(photo.width / photo.height) : 1;
  }

  return (
    <div
      ref={setElement}
      className="photo-grid"
      style={{
        gap,
        minHeight: width
          ? undefined
          : estimateHeight(photos.length, 1000, targetHeight, gap),
      }}
    >
      {rows.map((row) => (
        <div key={row[0]?.item} className="photo-grid__row" style={{ gap }}>
          {row.map((tile) => {
            const photo = photos[tile.item];
            if (!photo) return null;
            return (
              <button
                key={photo.key}
                type="button"
                className="photo-grid__item"
                style={{ width: tile.width, height: tile.height }}
                aria-label={openLabel(tile.item + 1)}
                onClick={() => setIndex(tile.item)}
              >
                <img
                  src={photo.thumbnail ?? photo.src}
                  width={photo.width}
                  height={photo.height}
                  alt={photo.alt}
                  loading="lazy"
                />
              </button>
            );
          })}
        </div>
      ))}
      <PhotoViewer
        photos={photos}
        title={title}
        index={index}
        onIndex={setIndex}
        labels={labels}
        isEndless={isEndless}
        slideMs={slideMs}
      />
    </div>
  );
}
