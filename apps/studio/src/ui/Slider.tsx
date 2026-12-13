import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useId,
  useRef,
  useState,
} from "react";
import { formatNumber, parseNumber, useI18n } from "../i18n/index.ts";

export interface SliderProps {
  label: string;
  description?: string | undefined;
  value: number;
  min: number;
  max: number;
  step: number;
  stops: readonly number[];
  fallback: number;
  unit: string;
  /** Text shown instead of the number, such as "No motion" at 0 ms. */
  valueText?: string;
  /** Its tokens were changed by hand: the value reads "Custom" and the track has no thumb. */
  custom?: boolean;
  /** `gesture` is true while a drag goes on, so the drag becomes one undo step. */
  onChange(value: number, gesture: boolean): void;
  onCommit(): void;
}

/** How close, as a share of the track, the pointer must be for a usual stop to hold the thumb. */
const STOP_PULL = 0.025;

function snap(value: number, step: number, min: number): number {
  const steps = Math.round((value - min) / step);
  return Number((min + steps * step).toFixed(4));
}

export function Slider(props: SliderProps) {
  const { label, description, value, min, max, step, stops, fallback, unit, custom } = props;
  const { lang, t } = useI18n();
  const valueText = custom ? t.custom : props.valueText;
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  // The pointer that drags, read synchronously: state would lag one render behind the moves.
  const dragPointer = useRef<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const span = max - min;
  const share = Math.min(1, Math.max(0, (value - min) / span));

  const set = (next: number, gesture = false) => {
    const clamped = Math.min(max, Math.max(min, snap(next, step, min)));
    if (clamped !== value || !gesture) props.onChange(clamped, gesture);
  };

  const fromPointer = (event: PointerEvent) => {
    const rect = track.current?.getBoundingClientRect();
    if (!rect) return;
    const raw = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const near = stops.find((s) => Math.abs((s - min) / span - raw) < STOP_PULL);
    set(near ?? min + raw * span, true);
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const above = stops.find((s) => s > value) ?? max;
    const below = [...stops].reverse().find((s) => s < value) ?? min;
    const moves: Record<string, number> = {
      ArrowRight: value + step,
      ArrowUp: value + step,
      ArrowLeft: value - step,
      ArrowDown: value - step,
      PageUp: above,
      PageDown: below,
      Home: min,
      End: max,
      Delete: fallback,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
    props.onCommit();
  };

  const commitDraft = () => {
    if (draft === null) return;
    const parsed = parseNumber(draft);
    setDraft(null);
    if (parsed !== null) {
      set(parsed);
      props.onCommit();
    }
  };

  const shown = formatNumber(lang, value);
  return (
    <div className="slider">
      <div className="slider-head">
        <span className="opt-label" id={`${id}-label`}>
          {label}
          {description && <span className="opt-desc">{description}</span>}
        </span>
        {valueText ? (
          <span className="num num-text">{valueText}</span>
        ) : (
          <label className="num">
            <span className="sr-only">{label}</span>
            <input
              inputMode="decimal"
              value={draft ?? shown}
              size={Math.max(2, shown.length)}
              onFocus={(e) => {
                setDraft(shown);
                e.currentTarget.select();
              }}
              onChange={(e) => setDraft(e.currentTarget.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  setDraft(null);
                  requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
                }
              }}
            />
            {unit && <span className="unit">{unit}</span>}
          </label>
        )}
      </div>
      <div
        ref={track}
        className={["track", dragging && "dragging", custom && "custom"].filter(Boolean).join(" ")}
        role="slider"
        tabIndex={0}
        aria-labelledby={`${id}-label`}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText ?? `${shown} ${unit}`.trim()}
        style={{ "--p": `${share * 100}%` } as CSSProperties}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // The gesture is the slider's: no text selection, and no drag of a selection made
          // elsewhere (which showed the not-allowed cursor and stopped the slider).
          e.preventDefault();
          window.getSelection()?.removeAllRanges();
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          dragPointer.current = e.pointerId;
          setDragging(true);
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (dragPointer.current === e.pointerId) fromPointer(e);
        }}
        onLostPointerCapture={(e) => {
          if (dragPointer.current !== e.pointerId) return;
          dragPointer.current = null;
          setDragging(false);
          props.onCommit();
        }}
        onDragStart={(e) => e.preventDefault()}
        onDoubleClick={() => {
          set(fallback);
          props.onCommit();
        }}
        onKeyDown={onKey}
      >
        <span className="rail">
          <span className="fill" />
        </span>
        {stops
          .filter((s) => s > min && s < max)
          .map((s) => (
            <span key={s} className="tick" style={{ left: `${((s - min) / span) * 100}%` }} />
          ))}
        <span className="thumb" />
      </div>
      <div className="scale" aria-hidden="true">
        <span>{formatNumber(lang, min)}</span>
        <span>
          {formatNumber(lang, max)} {unit}
        </span>
      </div>
    </div>
  );
}
