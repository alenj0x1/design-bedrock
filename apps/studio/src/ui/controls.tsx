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
  /** A number after the label, such as how many tokens changed. */
  count?: number | undefined;
  /** Shows the count in the warning tone, as problems do. */
  warn?: boolean;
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
          {option.count !== undefined && (
            <span className={option.warn ? "count" : "count-plain"}>{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Tabs drawn as text with a tone that slides to the selected one; arrows move between them. */
export function Tabs<T extends string>(props: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange(value: T): void;
  idPrefix: string;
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
    if (!next) return;
    props.onChange(next.value);
    requestAnimationFrame(() => {
      ref.current?.querySelectorAll("button")[props.options.indexOf(next)]?.focus();
    });
  };

  return (
    <div ref={ref} className="tabs" role="tablist" aria-label={props.label}>
      {pill && (
        <span
          className="pill"
          style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          aria-hidden="true"
        />
      )}
      {props.options.map((option, i) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          id={`${props.idPrefix}-tab-${option.value}`}
          // Only the selected tab's panel is rendered.
          aria-controls={i === index ? `${props.idPrefix}-panel-${option.value}` : undefined}
          aria-selected={i === index}
          tabIndex={i === index ? 0 : -1}
          onClick={() => props.onChange(option.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              move(-1);
            }
          }}
        >
          {option.label}
          {option.count !== undefined && option.count > 0 && (
            <span className={option.warn ? "count" : "count-plain"}>{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** One empty state everywhere: an icon in a soft box, a title, a line that adds something, an action. */
export function EmptyState(props: {
  icon: ReactNode;
  title: string;
  line: string;
  action: string;
  onAction(): void;
}) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        {props.icon}
      </span>
      <b>{props.title}</b>
      <span>{props.line}</span>
      <button type="button" className="btn btn-neutral" onClick={props.onAction}>
        {props.action}
      </button>
    </div>
  );
}
