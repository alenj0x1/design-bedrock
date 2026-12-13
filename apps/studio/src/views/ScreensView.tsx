import {
  type ComponentNode,
  type ComponentSpec,
  DOCUMENT_LIMITS,
  type DocumentNode,
  type OptionSpec,
  type ScreenDocument,
} from "@design-bedrock/specs";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  COMPONENT_WORDS,
  type ComponentWords,
  componentTitle,
  optionLabel,
  translateTree,
} from "../i18n/components.ts";
import { format, useI18n } from "../i18n/index.ts";
import {
  addChild,
  allowedChildren,
  duplicate,
  move,
  type NodePath,
  newNode,
  nodeAt,
  outline,
  removeAt,
  SPEC_MAP,
  samePath,
  setProp,
  setText,
} from "../state/screen-doc.ts";
import { inLanguage, SCREENS } from "../state/screens.ts";
import type { ThemeStore } from "../state/store.ts";
import { Segmented, Switch } from "../ui/controls.tsx";
import { ArrowDown, ArrowUp, Copy, Download, Trash } from "../ui/icons.tsx";

type Value = string | number | boolean | null;

/** Brings a row into view inside its own scroll box only, never scrolling the page. */
function keepInView(element: HTMLElement | null) {
  const box = element?.closest<HTMLElement>(".composer-scroll");
  if (!element || !box) return;
  const top = element.offsetTop;
  const bottom = top + element.offsetHeight;
  if (top < box.scrollTop) box.scrollTop = top;
  else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
}

export function ScreensView(props: {
  store: ThemeStore;
  screen: ScreenDocument;
  onExport(): void;
}) {
  const { t, lang } = useI18n();
  const words = COMPONENT_WORDS[lang];
  const { store, screen } = props;
  const [selected, setSelected] = useState<NodePath>([]);
  const rows = useMemo(() => outline(screen), [screen]);
  // A node that went away (undo, removal) leaves the selection on the nearest one still there.
  const current: NodePath = useMemo(() => {
    let path = selected;
    while (path.length > 0 && nodeAt(screen, path) === undefined) path = path.slice(0, -1);
    return path;
  }, [screen, selected]);
  const node = nodeAt(screen, current);
  const change = (next: (doc: ScreenDocument) => ScreenDocument, gesture?: string) =>
    store.updateScreen(next, gesture);

  const titleId = useId();
  return (
    <div className="composer-side">
      <div className="composer-head">
        <label className="composer-field">
          <span className="opt-label">{t.startFrom}</span>
          <select
            className="st-select"
            value=""
            title={t.startFromHint}
            onChange={(event) => {
              const chosen = SCREENS.find((s) => s.id === event.currentTarget.value);
              if (!chosen) return;
              change(() => inLanguage(chosen.doc, lang));
              setSelected([]);
            }}
          >
            <option value="" disabled>
              {t.startFrom}
            </option>
            {SCREENS.map((s) => (
              <option key={s.id} value={s.id}>
                {t.screens[s.id]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-neutral" onClick={props.onExport}>
          <Download />
          <span>{t.exportScreen}</span>
        </button>
      </div>
      <div className="composer-scroll">
        <TextInput
          id={titleId}
          label={t.screenTitle}
          value={screen.title ?? ""}
          maxLength={DOCUMENT_LIMITS.title}
          onChange={(text) => {
            const title = text.trim() === "" ? undefined : text;
            const { title: _, ...rest } = screen;
            const next = title === undefined ? rest : { ...rest, title };
            change(() => next, "screen:title");
            return true;
          }}
          onDone={() => store.endGesture()}
        />
        <Outline
          rows={rows}
          selected={current}
          words={words}
          onSelect={setSelected}
          onChange={(next, path) => {
            change(next);
            if (path) setSelected(path);
          }}
          screen={screen}
        />
        {node !== undefined && (
          <Inspector
            key={current.join(".")}
            node={node}
            path={current}
            words={words}
            screen={screen}
            onChange={change}
            onDone={() => store.endGesture()}
          />
        )}
      </div>
    </div>
  );
}

function rowLabel(node: DocumentNode, words: ComponentWords, textWord: string): string {
  if (typeof node === "string") return node || textWord;
  const spec = SPEC_MAP.get(node.component);
  return spec ? componentTitle(spec, words) : node.component;
}

/** The screen as a tree: arrows move, Delete removes, Alt with an arrow moves the node. */
function Outline(props: {
  rows: { path: NodePath; node: DocumentNode }[];
  selected: NodePath;
  words: ComponentWords;
  screen: ScreenDocument;
  onSelect(path: NodePath): void;
  onChange(next: (doc: ScreenDocument) => ScreenDocument, select?: NodePath): void;
}) {
  const { t, lang } = useI18n();
  const { rows, selected } = props;
  const items = useRef(new Map<string, HTMLDivElement>());
  const focusNext = useRef(false);
  const index = rows.findIndex((row) => samePath(row.path, selected));
  const node = rows[index]?.node;
  const spec = node && typeof node !== "string" ? SPEC_MAP.get(node.component) : undefined;
  const children = spec ? allowedChildren(spec) : [];
  const isRoot = selected.length === 0;
  const last = selected.at(-1) ?? 0;
  const parent = nodeAt(props.screen, selected.slice(0, -1));
  const siblings = parent && typeof parent !== "string" ? (parent.children?.length ?? 0) : 0;

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    const element = items.current.get(selected.join("."));
    element?.focus({ preventScroll: true });
    keepInView(element ?? null);
  });

  const select = (path: NodePath | undefined) => {
    if (!path) return;
    focusNext.current = true;
    props.onSelect(path);
  };
  const edit = (next: (doc: ScreenDocument) => ScreenDocument, path?: NodePath) => {
    focusNext.current = true;
    props.onChange(next, path);
  };
  const add = (name: string) => {
    if (!spec) return;
    const child: DocumentNode | null =
      name === "text"
        ? (COMPONENT_WORDS[lang].text.Text ?? "Text")
        : (() => {
            const fresh = newNode(name);
            return fresh ? translateTree(fresh, SPEC_MAP, COMPONENT_WORDS[lang]) : null;
          })();
    if (child === null) return;
    const count = typeof node === "string" ? 0 : (node?.children?.length ?? 0);
    edit((doc) => addChild(doc, selected, child), [...selected, count]);
  };
  const remove = () => !isRoot && edit((doc) => removeAt(doc, selected), selected.slice(0, -1));
  const shift = (delta: number) => {
    if (isRoot) return;
    const target = [...selected.slice(0, -1), last + delta];
    edit((doc) => move(doc, selected, delta), target);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key;
    if (event.altKey && (key === "ArrowUp" || key === "ArrowDown")) {
      event.preventDefault();
      shift(key === "ArrowUp" ? -1 : 1);
    } else if (key === "ArrowDown") {
      event.preventDefault();
      select(rows[index + 1]?.path);
    } else if (key === "ArrowUp") {
      event.preventDefault();
      select(rows[index - 1]?.path);
    } else if (key === "Home") {
      event.preventDefault();
      select(rows[0]?.path);
    } else if (key === "End") {
      event.preventDefault();
      select(rows.at(-1)?.path);
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      if (!isRoot) select(selected.slice(0, -1));
    } else if (key === "ArrowRight") {
      event.preventDefault();
      if (typeof node !== "string" && node?.children?.length) select([...selected, 0]);
    } else if (key === "Delete" || key === "Backspace") {
      event.preventDefault();
      remove();
    }
  };

  const name = node ? rowLabel(node, props.words, t.textNode) : "";
  return (
    <section className="outline">
      <div className="outline-tools">
        <select
          className="st-select"
          value=""
          disabled={children.length === 0}
          aria-label={format(t.addInsideOf, { name })}
          onChange={(event) => add(event.currentTarget.value)}
        >
          <option value="" disabled>
            {t.addInside}
          </option>
          {children.map((child) => {
            const childSpec = SPEC_MAP.get(child);
            return (
              <option key={child} value={child}>
                {childSpec ? componentTitle(childSpec, props.words) : t.textNode}
              </option>
            );
          })}
        </select>
        <span className="outline-buttons">
          <ToolButton label={t.moveUp} disabled={isRoot || last === 0} onClick={() => shift(-1)}>
            <ArrowUp />
          </ToolButton>
          <ToolButton
            label={t.moveDown}
            disabled={isRoot || last >= siblings - 1}
            onClick={() => shift(1)}
          >
            <ArrowDown />
          </ToolButton>
          <ToolButton
            label={t.duplicate}
            disabled={isRoot}
            onClick={() =>
              edit((doc) => duplicate(doc, selected), [...selected.slice(0, -1), last + 1])
            }
          >
            <Copy />
          </ToolButton>
          <ToolButton label={t.remove} disabled={isRoot} onClick={remove}>
            <Trash />
          </ToolButton>
        </span>
      </div>
      <div className="tree" role="tree" aria-label={t.outlineLabel} onKeyDown={onKeyDown}>
        {rows.map((row) => {
          const key = row.path.join(".");
          const isText = typeof row.node === "string";
          const chosen = samePath(row.path, selected);
          return (
            // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard navigation is handled on the parent tree
            <div
              key={key}
              ref={(element) => {
                if (element) items.current.set(key, element);
                else items.current.delete(key);
              }}
              role="treeitem"
              aria-level={row.path.length + 1}
              aria-selected={chosen}
              tabIndex={chosen ? 0 : -1}
              className={isText ? "tree-row tree-text" : "tree-row"}
              style={{ paddingInlineStart: `calc(${row.path.length} * var(--bd-space-4))` }}
              onClick={() => select(row.path)}
            >
              <span className="tree-name">{rowLabel(row.node, props.words, t.textNode)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ToolButton(props: {
  label: string;
  disabled: boolean;
  onClick(): void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={props.label}
      title={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

/** Whether an option applies with the node's current values: `requires` holds. */
function applies(spec: ComponentSpec, option: OptionSpec, node: ComponentNode): boolean {
  return Object.entries(option.requires ?? {}).every(
    ([other, wanted]) => (node.props?.[other] ?? spec.options[other]?.default) === wanted,
  );
}

/** The controls of the selected node, made from its spec's option types. */
function Inspector(props: {
  node: DocumentNode;
  path: NodePath;
  words: ComponentWords;
  screen: ScreenDocument;
  onChange(next: (doc: ScreenDocument) => ScreenDocument, gesture?: string): void;
  onDone(): void;
}) {
  const { t } = useI18n();
  const { node, path } = props;
  const gesture = (key: string) => `screen:${path.join(".")}:${key}`;
  if (typeof node === "string") {
    return (
      <section className="inspector">
        <TextInput
          label={t.textContent}
          value={node}
          maxLength={DOCUMENT_LIMITS.text}
          multiline
          onChange={(text) => {
            const next = setText(props.screen, path, text);
            if (next === props.screen) return false;
            props.onChange(() => next, gesture("text"));
            return true;
          }}
          onDone={props.onDone}
        />
      </section>
    );
  }
  const spec = SPEC_MAP.get(node.component);
  if (!spec) return null;
  const set = (key: string, value: Value | undefined, typing = false) => {
    const next = setProp(props.screen, path, key, value);
    if (next === props.screen) return false;
    props.onChange(() => next, typing ? gesture(key) : undefined);
    return true;
  };
  const options = Object.entries(spec.options).filter(([, option]) => applies(spec, option, node));
  return (
    <section className="inspector" aria-label={componentTitle(spec, props.words)}>
      <h2 className="inspector-title">{componentTitle(spec, props.words)}</h2>
      {options.map(([key, option]) => (
        <OptionControl
          key={key}
          name={key}
          option={option}
          value={node.props?.[key]}
          label={optionLabel(key, props.words)}
          words={props.words}
          onSet={set}
          onDone={props.onDone}
        />
      ))}
    </section>
  );
}

function OptionControl(props: {
  name: string;
  option: OptionSpec;
  value: Value | undefined;
  label: string;
  words: ComponentWords;
  onSet(key: string, value: Value | undefined, typing?: boolean): boolean;
  onDone(): void;
}) {
  const { t } = useI18n();
  const { option, name, label } = props;
  const value = props.value ?? option.default;
  switch (option.type) {
    case "enum": {
      const values = option.values ?? [];
      const unset = option.default === null;
      const choices = [...(unset ? [""] : []), ...values];
      const word = (v: string) => (v === "" ? t.notSet : (props.words.values[v] ?? v));
      if (choices.length <= 4) {
        return (
          <div className="inspector-row">
            <span className="opt-label">{label}</span>
            <Segmented<string>
              label={label}
              small
              value={typeof value === "string" ? value : ""}
              options={choices.map((v) => ({ value: v, label: word(v) }))}
              onChange={(v) => props.onSet(name, v === "" ? undefined : v)}
            />
          </div>
        );
      }
      return (
        <label className="inspector-row">
          <span className="opt-label">{label}</span>
          <select
            className="st-select"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => {
              const v = event.currentTarget.value;
              props.onSet(name, v === "" ? undefined : v);
            }}
          >
            {choices.map((v) => (
              <option key={v} value={v}>
                {word(v)}
              </option>
            ))}
          </select>
        </label>
      );
    }
    case "boolean":
      if (option.default === null) {
        const current = value === true ? "true" : value === false ? "false" : "";
        return (
          <div className="inspector-row">
            <span className="opt-label">{label}</span>
            <Segmented<string>
              label={label}
              small
              value={current}
              options={[
                { value: "", label: t.notSet },
                { value: "true", label: t.yes },
                { value: "false", label: t.no },
              ]}
              onChange={(v) => props.onSet(name, v === "" ? undefined : v === "true")}
            />
          </div>
        );
      }
      return (
        <Switch label={label} checked={value === true} onChange={(on) => props.onSet(name, on)} />
      );
    case "number":
      return (
        <NumberInput
          label={label}
          value={typeof value === "number" ? value : null}
          option={option}
          onChange={(n) => props.onSet(name, n === null ? undefined : n, true)}
          onDone={props.onDone}
        />
      );
    case "url":
    case "string":
      return (
        <TextInput
          label={label}
          value={typeof props.value === "string" ? props.value : ""}
          placeholder={typeof option.default === "string" ? option.default : undefined}
          maxLength={
            option.maxLength ??
            (option.type === "url" ? DOCUMENT_LIMITS.attribute : DOCUMENT_LIMITS.text)
          }
          onChange={(text) => props.onSet(name, text === "" ? undefined : text, true)}
          onDone={props.onDone}
        />
      );
  }
}

/**
 * A text field that keeps what is typed even when the document refuses it, and says so; the
 * document only ever holds a valid value.
 */
function TextInput(props: {
  id?: string;
  label: string;
  value: string;
  maxLength: number;
  placeholder?: string | undefined;
  multiline?: boolean;
  onChange(text: string): boolean;
  onDone(): void;
}) {
  const { t } = useI18n();
  const autoId = useId();
  const fieldId = props.id ?? autoId;
  const [draft, setDraft] = useState(props.value);
  const [refused, setRefused] = useState(false);
  const errorId = useId();
  // An undo or another edit changes the value from outside: the field follows it.
  useEffect(() => {
    setDraft(props.value);
    setRefused(false);
  }, [props.value]);
  const shared = {
    id: fieldId,
    value: draft,
    maxLength: props.maxLength,
    placeholder: props.placeholder,
    "aria-invalid": refused || undefined,
    "aria-describedby": refused ? errorId : undefined,
    onBlur: () => {
      props.onDone();
      if (refused) {
        setDraft(props.value);
        setRefused(false);
      }
    },
    onChange: (event: { currentTarget: { value: string } }) => {
      const text = event.currentTarget.value;
      setDraft(text);
      setRefused(text !== props.value && !props.onChange(text));
    },
  };
  return (
    <label className="inspector-field" htmlFor={fieldId}>
      <span className="opt-label">{props.label}</span>
      {props.multiline ? (
        <textarea className="st-input" rows={3} {...shared} />
      ) : (
        <input className="st-input" type="text" {...shared} />
      )}
      <span id={errorId} className={refused ? "field-error on" : "field-error"}>
        {t.notAllowed}
      </span>
    </label>
  );
}

function NumberInput(props: {
  label: string;
  value: number | null;
  option: OptionSpec;
  onChange(value: number | null): boolean;
  onDone(): void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(props.value === null ? "" : String(props.value));
  const [refused, setRefused] = useState(false);
  const errorId = useId();
  useEffect(() => {
    setDraft(props.value === null ? "" : String(props.value));
    setRefused(false);
  }, [props.value]);
  const { min, max, step } = props.option;
  return (
    <label className="inspector-field">
      <span className="opt-label">{props.label}</span>
      <input
        className="st-input"
        type="number"
        inputMode="decimal"
        value={draft}
        min={min}
        max={max}
        step={step ?? "any"}
        placeholder={typeof props.option.default === "number" ? String(props.option.default) : ""}
        aria-invalid={refused || undefined}
        aria-describedby={refused ? errorId : undefined}
        onChange={(event) => {
          const text = event.currentTarget.value;
          setDraft(text);
          const n = text.trim() === "" ? null : Number(text);
          setRefused(
            (n !== null && !Number.isFinite(n)) ||
              (n !== props.value && !props.onChange(n !== null && Number.isFinite(n) ? n : null)),
          );
        }}
        onBlur={() => {
          props.onDone();
          if (refused) {
            setDraft(props.value === null ? "" : String(props.value));
            setRefused(false);
          }
        }}
      />
      <span id={errorId} className={refused ? "field-error on" : "field-error"}>
        {t.notAllowed}
      </span>
    </label>
  );
}
