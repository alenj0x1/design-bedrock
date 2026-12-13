import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { WebFont } from "../fonts/catalog.ts";
import { sampleFamily } from "../fonts/faces.ts";
import { useI18n } from "../i18n/index.ts";
import {
  type FontChoice,
  type FontGroup,
  filterGroups,
  fontGroups,
  moveActive,
} from "../state/font-picker.ts";
import type { ThemeStore } from "../state/store.ts";
import { FONT_STACKS, type FontRole, fontOf, setFont, type ThemeDoc } from "../state/theme-doc.ts";
import { Check, Chevron, Search } from "../ui/icons.tsx";

/** The CSS family list of an installed-font stack, for its sample. */
function stackFamily(role: FontRole, id: keyof typeof FONT_STACKS): string | undefined {
  const stack = FONT_STACKS[id];
  if (stack) return stack.map((f) => (f.includes(" ") ? `"${f}"` : f)).join(", ");
  return role === "mono" ? "var(--bd-font-family-mono)" : undefined;
}

/**
 * A name shown in its own typeface. A web font's files are fetched only once its row has been
 * on screen, so opening the list does not download every font.
 */
function Sample(props: { text: string; kind: FontRole; choice: FontChoice | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  const font: WebFont | null = props.choice?.kind === "web" ? props.choice.font : null;
  const [family, setFamily] = useState<string | undefined>(undefined);

  useEffect(() => {
    const choice = props.choice;
    if (choice?.kind !== "web") {
      setFamily(choice ? stackFamily(props.kind, choice.id) : undefined);
      return;
    }
    const element = ref.current;
    if (!element || !font) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setFamily(`"${sampleFamily(font)}", var(--bd-font-family-sans)`);
      observer.disconnect();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [props.choice, props.kind, font]);

  return (
    <span ref={ref} className="font-sample" style={family ? { fontFamily: family } : undefined}>
      {props.text}
    </span>
  );
}

export function FontPicker(props: {
  kind: FontRole;
  label: string;
  doc: ThemeDoc;
  store: ThemeStore;
}) {
  const { kind: role, doc, store } = props;
  const { t } = useI18n();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });

  const current = fontOf(doc, role);
  const groups = useMemo(() => fontGroups(role), [role]);
  const nameOf = (choice: FontChoice) =>
    choice.kind === "web" ? choice.font.family : t.fonts[choice.id];
  const shown: FontGroup[] = filterGroups(groups, query, nameOf);
  const ids = shown.flatMap((group) => group.choices.map((choice) => choice.id));
  const currentChoice =
    groups.flatMap((group) => group.choices).find((choice) => choice.id === current) ?? null;
  const optionId = (choice: string) => `${id}-${choice}`;

  const close = useCallback((focusTrigger: boolean) => {
    setOpen(false);
    setQuery("");
    if (focusTrigger) trigger.current?.focus();
  }, []);

  const choose = (choice: string) => {
    store.update((d) => setFont(d, role, choice));
    setActive(choice);
  };

  const currentRef = useRef(current);
  currentRef.current = current;

  // Opening starts on the current choice, with the search field focused.
  useEffect(() => {
    if (!open) return;
    setActive(currentRef.current);
    input.current?.focus();
    const container = root.current;
    const onPointer = (event: PointerEvent) => {
      if (!container?.contains(event.target as Node)) close(false);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!container?.contains(event.relatedTarget as Node | null)) close(false);
    };
    document.addEventListener("pointerdown", onPointer);
    container?.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      container?.removeEventListener("focusout", onFocusOut);
    };
  }, [open, close]);

  // The active row stays in view; only the list scrolls, never the panel or the page.
  useEffect(() => {
    const box = list.current;
    const row = active ? document.getElementById(optionId(active)) : null;
    if (!box || !row || !box.contains(row)) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = top + row.offsetHeight - box.clientHeight;
    }
  });

  const onScroll = () => {
    const box = list.current;
    if (!box) return;
    const next = {
      top: box.scrollTop > 2,
      bottom: box.scrollTop + box.clientHeight < box.scrollHeight - 2,
    };
    if (next.top !== fade.top || next.bottom !== fade.bottom) setFade(next);
  };
  useEffect(onScroll);

  const activeShown = active !== null && ids.includes(active) ? active : null;
  const fadeClass = [fade.top && "fade-top", fade.bottom && "fade-bottom"]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={root} className="font-pick">
      <span className="opt-label" id={`${id}-label`}>
        {props.label}
      </span>
      <button
        ref={trigger}
        type="button"
        className="font-trigger"
        aria-expanded={open}
        aria-controls={`${id}-pop`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <span id={`${id}-value`} className="font-trigger-value">
          <Sample
            text={currentChoice ? nameOf(currentChoice) : t.fonts.custom}
            kind={role}
            choice={currentChoice}
          />
        </span>
        <Chevron />
      </button>
      {open && (
        <div className="font-pop" id={`${id}-pop`}>
          <label className="search font-search">
            <Search />
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-label={t.fontSearch}
              placeholder={t.fontSearch}
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={activeShown ? optionId(activeShown) : undefined}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => {
                const text = e.currentTarget.value;
                setQuery(text);
                const first = filterGroups(groups, text, nameOf)[0]?.choices[0];
                setActive(first?.id ?? null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close(true);
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (activeShown) choose(activeShown);
                  close(true);
                  return;
                }
                const next = moveActive(ids, activeShown, e.key);
                if (next === null) return;
                e.preventDefault();
                setActive(next);
              }}
            />
          </label>
          <div
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label={props.label}
            className={`font-list ${fadeClass}`}
            onScroll={onScroll}
            // Rows are not focusable: pressing one keeps the focus in the search field.
            onPointerDown={(event) => event.preventDefault()}
          >
            {shown.length === 0 && <p className="font-none">{t.fontNone}</p>}
            {shown.map((group) => (
              // biome-ignore lint/a11y/useSemanticElements: grouped options inside a listbox follow WAI-ARIA group semantics
              <div
                key={group.key}
                role="group"
                aria-labelledby={`${id}-g-${group.key}`}
                className="font-group"
              >
                <span id={`${id}-g-${group.key}`} className="font-group-name">
                  {t.fontGroups[group.key]}
                </span>
                {group.choices.map((choice) => (
                  // biome-ignore lint/a11y/useFocusableInteractive: listbox options take focus through aria-activedescendant
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the search field handles the keys
                  <div
                    key={choice.id}
                    id={optionId(choice.id)}
                    role="option"
                    aria-selected={choice.id === current}
                    className={choice.id === activeShown ? "font-option active" : "font-option"}
                    onClick={() => choose(choice.id)}
                  >
                    <Sample text={nameOf(choice)} kind={role} choice={choice} />
                    {choice.id === current && <Check />}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
