import { useId } from 'react';

interface SliderRowProps {
  label: string;
  /** Names the button that puts the slider back. */
  resetLabel: string;
  low: number;
  high: number;
  step: number;
  neutral: number;
  value: number;
  /** @default No unit */
  unit?: string;
  onChange: (value: number) => void;
}

/**
 * A slider with its value, which is pressed to put the slider back.
 * @param props - The range and the value.
 * @returns The row.
 */
export function SliderRow(props: SliderRowProps) {
  const { label, resetLabel, low, high, step, neutral, value } = props;
  const { unit = '', onChange } = props;
  const id = useId();
  const digits = step < 0.01 ? 3 : step < 0.1 ? 2 : 1;
  return (
    <div className="photo-editor__slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={low}
        max={high}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <button
        type="button"
        disabled={value === neutral}
        aria-label={resetLabel}
        onClick={() => onChange(neutral)}
      >
        {value.toFixed(digits)}
        {unit}
      </button>
    </div>
  );
}
