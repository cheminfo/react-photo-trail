import { useId, useLayoutEffect, useRef, useState } from 'react';

import type { ColourTransform } from '../edit/colour.ts';
import { colourMatrixValues } from '../edit/colour.ts';
import type { CropRectangle, PixelSize } from '../edit/geometry.ts';
import type { PhotoEdit } from '../edit/photoEdit.ts';
import { renderPhoto } from '../edit/renderPhoto.ts';
import { MAX_ZOOM } from '../edit/view.ts';

import { CropBox } from './CropBox.tsx';
import type { PhotoEditorLabels } from './labels.ts';
import type { EditorCamera } from './useEditorCamera.ts';
import { useEditorGestures } from './useEditorGestures.ts';
import { ZOOM_STEP } from './useEditorKeys.ts';

interface EditorRoomProps {
  onElement: (element: HTMLElement | null) => void;
  image: HTMLImageElement | null;
  size: PixelSize;
  edit: PhotoEdit;
  crop: CropRectangle;
  onCrop: (crop: CropRectangle | null) => void;
  transform: ColourTransform | null;
  camera: EditorCamera;
  isMoving: boolean;
  isBusy: boolean;
  alt: string;
  labels: PhotoEditorLabels;
}

/** Drawing more pixels than this on every step of the angle is too slow. */
const PREVIEW_SIDE = 1200;
const ZOOMED_SIDE = 2400;

/**
 * The photo with the crop over it.
 * @param props - The photo, the edit and the camera.
 * @returns The room.
 */
export function EditorRoom(props: EditorRoomProps) {
  const { onElement, image, size, edit, crop, onCrop, transform } = props;
  const { camera, isMoving, isBusy, alt, labels } = props;
  const { place, zoom, zoomBy, fit } = camera;
  const { orientation = 1, straighten = 0 } = edit;
  const { width, height } = size;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const isCropped = edit.crop !== undefined;
  const { isPanning, handlers } = useEditorGestures({
    surface,
    crop,
    isCropped,
    onCrop,
    camera,
    isMoving,
  });

  const drawn =
    Math.max(place.width, place.height) * globalThis.devicePixelRatio;
  const side = drawn > PREVIEW_SIDE ? ZOOMED_SIDE : PREVIEW_SIDE;
  const scale = Math.min(1, side / Math.max(width, height));
  useLayoutEffect(() => {
    if (!canvasRef.current || !image) return;
    renderPhoto(
      canvasRef.current,
      image,
      { width, height },
      { orientation, straighten },
      { isCropped: false, scale },
    );
  }, [image, width, height, orientation, straighten, scale]);

  // The colons React puts in an id are not allowed in a CSS url().
  const filterId = `photo-editor-${useId().replaceAll(':', '')}`;
  const state = isPanning ? 'panning' : isMoving ? 'moving' : 'cropping';
  return (
    <div
      ref={onElement}
      className={`photo-editor__room photo-editor__room--${state}`}
      tabIndex={-1}
      {...(isBusy ? undefined : handlers)}
    >
      <div
        className="photo-editor__frame"
        style={{
          left: place.left,
          top: place.top,
          width: place.width,
          height: place.height,
        }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={alt}
          style={transform ? { filter: `url(#${filterId})` } : undefined}
        />
        {image ? (
          <div
            ref={setSurface}
            className="photo-editor__surface"
            data-handle="new"
            data-testid="crop-surface"
          >
            <CropBox crop={crop} isCropped={isCropped} />
          </div>
        ) : null}
      </div>
      {transform ? (
        <svg className="photo-editor__filter" aria-hidden="true">
          <filter id={filterId} colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values={colourMatrixValues(transform)}
            />
          </filter>
        </svg>
      ) : null}
      <div className="photo-editor__zoom">
        <button
          type="button"
          aria-label={labels.zoomOut}
          title={labels.zoomOut}
          disabled={zoom <= 1}
          onClick={() => zoomBy(1 / ZOOM_STEP)}
        >
          −
        </button>
        <button
          type="button"
          aria-label={labels.fit}
          title={labels.fit}
          onClick={fit}
        >
          ×{zoom.toFixed(1)}
        </button>
        <button
          type="button"
          aria-label={labels.zoomIn}
          title={labels.zoomIn}
          disabled={zoom >= MAX_ZOOM}
          onClick={() => zoomBy(ZOOM_STEP)}
        >
          +
        </button>
      </div>
    </div>
  );
}
