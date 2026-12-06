import { type BuildResult, parseTheme } from "@design-bedrock/tokens";
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { format, formatNumber, parseNumber, useI18n } from "../i18n/index.ts";
import { paletteName, tokenName } from "../i18n/names.ts";
import {
  aliasStep,
  displayValue,
  editableNumber,
  overrideFor,
  palettes,
  stepContrast,
  TOKEN_GROUPS,
  type TokenGroup,
  type TokenRow,
  tokenRows,
  truncateRatio,
  unitOf,
} from "../state/inventory.ts";
import type { ThemeStore } from "../state/store.ts";
import { setToken, type ThemeDoc } from "../state/theme-doc.ts";
import { EmptyState, Segmented } from "../ui/controls.tsx";
import { Check, Layers, Reset, Search } from "../ui/icons.tsx";
import { colorOf } from "./colors.ts";

type Filter = "all" | "changed";
type ColorMode = "light" | "dark";

export function TokensView(props: {
  store: ThemeStore;
  doc: ThemeDoc;
  build: BuildResult;
  query: string;
  onClearQuery(): void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>("all");
  const rows = tokenRows(props.build, props.doc);
  const changed = rows.filter((r) => r.changed).length;
  const query = props.query.trim().toLocaleLowerCase();

  const matches = (text: string[]) => !query || text.join(" ").toLocaleLowerCase().includes(query);
  const visible = rows.filter(
    (r) =>
      r.group !== "palette" &&
      (filter === "all" || r.changed) &&
      matches([r.path, r.token.css, tokenName(r.path, t)]),
  );
  const families =
    filter === "all"
      ? palettes(props.build).filter((f) =>
          matches([f.name, paletteName(f.name, t), `palette.${f.name}`]),
        )
      : [];
  const byGroup = (group: TokenGroup) => visible.filter((r) => r.group === group);

  const reset = (path: string) =>
    props.store.update((doc) =>
      path.startsWith("color.")
        ? setToken(setToken(doc, path, undefined, "light"), path, undefined, "dark")
        : setToken(doc, path, undefined),
    );

  const empty = visible.length === 0 && families.length === 0;

  return (
    <div className="view" id="view-panel-tokens" role="tabpanel" aria-labelledby="view-tab-tokens">
      <div className="view-tools">
        <Segmented<Filter>
          label={t.filterLabel}
          small
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t.filterAll },
            { value: "changed", label: t.filterChanged, count: changed },
          ]}
        />
      </div>
      {empty ? (
        query ? (
          <EmptyState
            icon={<Search />}
            title={format(t.noMatch, { query: props.query.trim() })}
            line={t.noMatchTokens}
            action={t.clearSearch}
            onAction={props.onClearQuery}
          />
        ) : (
          <EmptyState
            icon={<Layers />}
            title={t.noChanges}
            line={t.noChangesLine}
            action={t.showAll}
            onAction={() => setFilter("all")}
          />
        )
      ) : (
        <div className="view-body">
          {TOKEN_GROUPS.map((group) => {
            if (group === "palette") {
              if (families.length === 0) return null;
              return (
                <section key={group} className="tgroup" aria-label={t.groups.palette}>
                  <div className="tgroup-head">
                    <h3>{t.groups.palette}</h3>
                  </div>
                  {families.map((family) => (
                    <div key={family.name} className="trow tk-palette">
                      <span className="tname">
                        <b>{paletteName(family.name, t)}</b>
                        <code>--bd-palette-{family.name}-*</code>
                      </span>
                      <span className="tstrip">
                        {family.steps.map((s) => (
                          <span
                            key={s.step}
                            title={`${s.step} ${s.color}`}
                            style={{ background: s.color }}
                          />
                        ))}
                      </span>
                    </div>
                  ))}
                </section>
              );
            }
            const list = byGroup(group);
            if (list.length === 0) return null;
            return (
              <section key={group} className="tgroup" aria-label={t.groups[group]}>
                <div className={group === "color" ? "tgroup-head tk-color" : "tgroup-head"}>
                  <h3>{t.groups[group]}</h3>
                  {group === "color" && (
                    <>
                      <span>{t.light}</span>
                      <span>{t.dark}</span>
                    </>
                  )}
                </div>
                {list.map((row) =>
                  group === "color" ? (
                    <ColorRow key={row.path} row={row} {...props} onReset={reset} />
                  ) : (
                    <ValueRow key={row.path} row={row} {...props} onReset={reset} />
                  ),
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface RowProps {
  row: TokenRow;
  store: ThemeStore;
  doc: ThemeDoc;
  build: BuildResult;
  onReset(path: string): void;
}

function Name({ row }: { row: TokenRow }) {
  const { t } = useI18n();
  return (
    <span className="tname">
      <b>{tokenName(row.path, t)}</b>
      <code>{row.token.css}</code>
    </span>
  );
}

function ResetButton({ row, onReset }: { row: TokenRow; onReset(path: string): void }) {
  const { t } = useI18n();
  if (!row.changed) return <span />;
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm treset"
      aria-label={format(t.resetToken, { name: tokenName(row.path, t) })}
      onClick={() => onReset(row.path)}
    >
      <Reset />
      <span>{t.reset}</span>
    </button>
  );
}

function ColorRow(props: RowProps) {
  const { row } = props;
  return (
    <div className={row.changed ? "trow tk-color changed" : "trow tk-color"}>
      <Name row={row} />
      <ColorCell {...props} mode="light" />
      <ColorCell {...props} mode="dark" />
      <ResetButton row={row} onReset={props.onReset} />
    </div>
  );
}

function ColorCell(props: RowProps & { mode: ColorMode }) {
  const { t, lang } = useI18n();
  const { row, mode, build } = props;
  const [open, setOpen] = useState(false);
  const cell = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = aliasStep(row.token, mode);
  const family = current ? palettes(build).find((f) => f.name === current.family) : undefined;
  const color = colorOf(build, row.path, mode);
  const label = current
    ? `${paletteName(current.family, t).toLocaleLowerCase()} ${current.step}`
    : color;

  // The list closes on any press outside it, other buttons included, and on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!cell.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!family || !current) {
    return (
      <span className="tswatch static">
        <i style={{ background: color }} />
        <span>{label}</span>
      </span>
    );
  }

  const choose = (step: string) => {
    props.store.update((doc) => setToken(doc, row.path, `{palette.${family.name}.${step}}`, mode));
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={cell} className="tcell">
      <button
        ref={trigger}
        type="button"
        className="tswatch"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={format(t.chooseStep, {
          name: tokenName(row.path, t),
          mode: mode === "light" ? t.light : t.dark,
        })}
        onClick={() => setOpen((o) => !o)}
      >
        <i style={{ background: color }} />
        <span>{label}</span>
      </button>
      {open && (
        <div
          className="steps"
          id={listId}
          role="listbox"
          aria-label={tokenName(row.path, t)}
          onKeyDown={(e) => {
            const options = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")];
            const at = options.indexOf(document.activeElement as HTMLElement);
            const moves: Record<string, number> = {
              ArrowDown: at + 1,
              ArrowUp: at - 1,
              Home: 0,
              End: options.length - 1,
            };
            const next = moves[e.key];
            if (next === undefined) return;
            e.preventDefault();
            options[Math.min(options.length - 1, Math.max(0, next))]?.focus();
          }}
        >
          {family.steps.map((s) => {
            const contrast = stepContrast(build, row.path, mode, s.color);
            const passes = !contrast || contrast.ratio >= contrast.minimum;
            const selected = s.step === current.step;
            return (
              <button
                key={s.step}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className={passes ? "step" : "step step-low"}
                onClick={() => choose(s.step)}
                ref={(element) => {
                  if (selected && element && document.activeElement === trigger.current)
                    element.focus();
                }}
              >
                <i style={{ background: s.color } as CSSProperties} />
                <span className="step-name">{format(t.step, { step: s.step })}</span>
                {contrast && (
                  <span className="step-ratio">
                    {formatNumber(lang, truncateRatio(contrast.ratio), 1)}
                  </span>
                )}
                {selected && <Check />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ValueRow(props: RowProps) {
  const { row } = props;
  return (
    <div className={row.changed ? "trow tk-value changed" : "trow tk-value"}>
      <Name row={row} />
      <ValueField {...props} />
      <ResetButton row={row} onReset={props.onReset} />
    </div>
  );
}

function ValueField({ row, store, doc }: RowProps) {
  const { t, lang } = useI18n();
  const number = editableNumber(row.token);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();

  if (number === null) {
    return <span className="tvalue static">{displayValue(row.token)}</span>;
  }

  const shown = formatNumber(lang, number);
  const commit = () => {
    if (draft === null) return;
    const parsed = parseNumber(draft);
    setDraft(null);
    // A cleared field cancels; text that is not a number says so.
    if (parsed === null || parsed === number) {
      setInvalid(parsed === null && draft.trim() !== "");
      return;
    }
    const next = setToken(doc, row.path, overrideFor(row.token.type, parsed));
    try {
      // A value the theme format refuses never reaches the document.
      parseTheme(next);
    } catch {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    store.update(() => next);
  };

  return (
    <span className="tvalue">
      <label className="num">
        <span className="sr-only">{format(t.valueOf, { name: tokenName(row.path, t) })}</span>
        <input
          inputMode="decimal"
          value={draft ?? shown}
          size={Math.max(3, (draft ?? shown).length)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onFocus={(e) => {
            setDraft(shown);
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setDraft(null);
              setInvalid(false);
              requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
            }
          }}
        />
        {unitOf(row.token.type) && <span className="unit">{unitOf(row.token.type)}</span>}
      </label>
      {invalid && (
        <span className="field-error on" id={errorId}>
          {t.valueInvalid}
        </span>
      )}
    </span>
  );
}
