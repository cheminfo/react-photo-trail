import { CORNERS } from '../edit/cropGesture.ts';
import type { CropRectangle } from '../edit/geometry.ts';

interface CropBoxProps {
  crop: CropRectangle;
  isCropped: boolean;
}

/**
 * The crop over the photo. Its corners resize it and its inside moves it.
 * @param props - The crop.
 * @param props.crop - The crop.
 * @param props.isCropped - False for the whole photo.
 * @returns The box.
 */
export function CropBox(props: CropBoxProps) {
  const { crop, isCropped } = props;
  const className = isCropped
    ? 'photo-editor__crop'
    : 'photo-editor__crop photo-editor__crop--whole';
  return (
    <div
      className={className}
      data-handle="move"
      data-testid="crop-box"
      style={{
        left: `${crop.x * 100}%`,
        top: `${crop.y * 100}%`,
        width: `${crop.width * 100}%`,
        height: `${crop.height * 100}%`,
      }}
    >
      {CORNERS.map((corner) => (
        <span
          key={corner}
          className={`photo-editor__corner photo-editor__corner--${corner}`}
          data-handle={corner}
          data-testid={`crop-${corner}`}
        />
      ))}
    </div>
  );
}
