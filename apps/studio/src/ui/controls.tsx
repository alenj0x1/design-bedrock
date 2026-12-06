import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

export function Switch(props: {
  label: string;
  description?: string;
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  return (
    <div className="opt">
      <span className="opt-label">
        {props.label}
        {props.description && <span className="opt-desc">{props.description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={props.checked}
        aria-label={props.label}
        onClick={() => props.onChange(!props.checked)}
      >
        <svg className="switch-check" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.5 8.5l2.2 2.2 4.8-5" />
        </svg>
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/** A radio group drawn as a segmented control, with a pill that slides to the chosen option. */
export function Segmented<T extends string>(props: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T | "custom";
  onChange(value: T): void;
  small?: boolean;
  iconsOnPhone?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const index = props.options.findIndex((o) => o.value === props.value);

  useLayoutEffect(() => {
    const root = ref.current;
    const measure = () => {
      const button = root?.querySelectorAll("button")[index];
      setPill(button ? { x: button.offsetLeft, w: button.offsetWidth } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (root) observer.observe(root);
    return () => observer.disconnect();
  }, [index]);

  const move = (delta: number) => {
    const count = props.options.length;
    const next = props.options[(Math.max(0, index) + delta + count) % count];
    if (next) {
      props.onChange(next.value);
      requestAnimationFrame(() => {
        const buttons = ref.current?.querySelectorAll("button");
        buttons?.[props.options.indexOf(next)]?.focus();
      });
    }
  };

  const classes = ["seg", props.small && "seg-sm", props.iconsOnPhone && "seg-icons"];
  return (
    <div
      ref={ref}
      className={classes.filter(Boolean).join(" ")}
      role="radiogroup"
      aria-label={props.label}
    >
      {pill && (
        <span
          className="pill"
          style={{ transform: `translateX(${pill.x - 2}px)`, width: pill.w }}
          aria-hidden="true"
        />
      )}
      {props.options.map((option, i) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled ARIA radio group with a roving tab stop
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={i === index}
          tabIndex={i === index || (index === -1 && i === 0) ? 0 : -1}
          onClick={() => props.onChange(option.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            }
          }}
        >
          {option.icon}
          <span className="label">{option.label}</span>
        </button>
      ))}
    </div>
  );
}
