import type { ReactNode, SyntheticEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { compileColour } from '../edit/colour.ts';
import type { PixelSize } from '../edit/geometry.ts';
import { straightenedSize } from '../edit/geometry.ts';
import { uprightSize } from '../edit/orientation.ts';
import type { PhotoEdit } from '../edit/photoEdit.ts';
import {
  editedSize,
  effectiveCrop,
  isNeutralEdit,
  isSameEdit,
  withColour,
  withColours,
  withCrop,
  withStraighten,
  withTurn,
} from '../edit/photoEdit.ts';

import { AutoColours } from './AutoColours.tsx';
import { EditorPanel } from './EditorPanel.tsx';
import { EditorRoom } from './EditorRoom.tsx';
import { Histogram } from './Histogram.tsx';
import type { EditorTurn, PhotoEditorLabels } from './labels.ts';
import { EDITOR_LABELS_EN } from './labels.ts';
import { useEditorCamera } from './useEditorCamera.ts';
import { useEditorKeys } from './useEditorKeys.ts';
import { usePhotoSample } from './usePhotoSample.ts';

export interface PhotoEditorProps {
  /** The original: upright, and without any edit. */
  src: string;
  /** The original in pixels, which `src` may be a smaller version of. */
  size: PixelSize;
  /**
   * The edit to start from.
   * @default No edit
   */
  edit?: PhotoEdit;
  /**
   * The editor starts again from `edit` when this changes.
   * @default Never
   */
  revision?: string | number;
  /** What the photo shows, for a screen reader. */
  alt: string;
  /** @default EDITOR_LABELS_EN */
  labels?: PhotoEditorLabels;
  /**
   * Whether a straightened photo without a crop keeps its black corners.
   * @default false
   */
  keepCorners?: boolean;
  /**
   * Keeps the edit, then closes the editor. When it fails, its message is shown
   * and the editor stays open. `renderPhoto` draws the result from the image.
   */
  onSave: (edit: PhotoEdit, image: HTMLImageElement) => Promise<void> | void;
  onClose: () => void;
  /**
   * Turns the photo at once instead of adding the turn to the edit. Change
   * `revision` when it is done.
   * @default The turn is part of the edit
   */
  onTurn?: (change: EditorTurn) => Promise<void> | void;
  /**
   * Goes back to the photo as it was taken, at once. It has its own button.
   * @default No button
   */
  onRevert?: () => Promise<void> | void;
  /**
   * A line under the sliders.
   * @default Nothing
   */
  note?: ReactNode;
}

const NO_EDIT: PhotoEdit = {};

/**
 * Turns, straightens, crops and corrects a photo, over the whole page. It never
 * changes the photo: it gives an edit to keep next to it, which can be changed
 * or taken off later. Needs `styles/editor.css`.
 * @param props - The photo, and what to do with the edit.
 * @returns The editor.
 */
export function PhotoEditor(props: PhotoEditorProps) {
  const { src, size, edit: initial = NO_EDIT, revision, alt } = props;
  const { labels = EDITOR_LABELS_EN, keepCorners = false, note } = props;
  const { onSave, onClose, onTurn, onRevert } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [room, setRoom] = useState<HTMLElement | null>(null);
  const [edit, setEdit] = useState(initial);
  const [seeded, setSeeded] = useState(revision);
  const [loaded, setLoaded] = useState<HTMLImageElement | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (seeded !== revision) {
    setSeeded(revision);
    setEdit(initial);
  }

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  // On a button, the space bar would press it instead of moving the photo.
  useEffect(() => {
    room?.focus();
  }, [room]);

  const { orientation = 1, straighten = 0, colour } = edit;
  const frame = straightenedSize(uprightSize(size, orientation), straighten);
  const crop = effectiveCrop(edit, size, keepCorners);
  const transform = useMemo(() => compileColour(colour), [colour]);
  const camera = useEditorCamera(room, frame, revision);
  // The photo of the former address does not have the new size.
  const image = loaded?.getAttribute('src') === src ? loaded : null;
  const sample = usePhotoSample(image, size, edit, keepCorners);
  const canSave = !isBusy && image !== null && !isSameEdit(initial, edit);

  async function run(action: () => Promise<void> | void) {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : String(error_));
    }
    setIsBusy(false);
  }
  function save() {
    if (canSave) void run(() => onSave(edit, image));
  }
  function turn(change: EditorTurn) {
    if (onTurn) void run(() => onTurn(change));
    else setEdit((current) => withTurn(current, change));
  }
  function handleCancel(event: SyntheticEvent) {
    event.preventDefault();
    if (!isBusy) onClose();
  }

  useEditorKeys({
    onSave: save,
    onFit: camera.fit,
    onZoom: camera.zoomBy,
    onSpace: setIsMoving,
  });

  return createPortal(
    <dialog
      ref={dialogRef}
      className="photo-editor"
      aria-label={labels.title}
      onCancel={handleCancel}
    >
      <img
        key={src}
        hidden
        alt=""
        src={src}
        onLoad={(event) => setLoaded(event.currentTarget)}
        onError={() => setError(labels.loadError)}
      />
      <EditorRoom
        onElement={setRoom}
        image={image}
        size={size}
        edit={edit}
        crop={crop}
        onCrop={(next) =>
          setEdit((current) => withCrop(current, next, size, keepCorners))
        }
        transform={transform}
        camera={camera}
        isMoving={isMoving}
        isBusy={isBusy}
        alt={alt}
        labels={labels}
      />
      <EditorPanel
        edit={edit}
        result={editedSize(edit, size, keepCorners)}
        labels={labels}
        isBusy={isBusy}
        onTurn={turn}
        onStraighten={(degrees) =>
          setEdit((current) => withStraighten(current, degrees))
        }
        onColour={(field, value) =>
          setEdit((current) => withColour(current, field, value))
        }
      >
        <Histogram
          sample={sample}
          transform={transform}
          label={labels.histogram}
        />
        <AutoColours
          sample={sample}
          colour={colour}
          labels={labels}
          onPick={(next) => setEdit((current) => withColours(current, next))}
        />
      </EditorPanel>
      <div className="photo-editor__actions">
        {error ? <p role="alert">{error}</p> : null}
        {note ? <p className="photo-editor__note">{note}</p> : null}
        <button
          type="button"
          disabled={isBusy || isNeutralEdit(edit)}
          onClick={() => setEdit(NO_EDIT)}
        >
          {labels.reset}
        </button>
        {onRevert ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void run(onRevert)}
          >
            {labels.revert}
          </button>
        ) : null}
        <span className="photo-editor__spacer" />
        <button type="button" disabled={isBusy} onClick={onClose}>
          {labels.cancel}
        </button>
        <button
          type="button"
          className="photo-editor__save"
          disabled={!canSave}
          onClick={save}
        >
          {isBusy ? labels.saving : labels.save}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
