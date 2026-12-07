import type { BuildResult } from "@design-bedrock/tokens";
import { type CSSProperties, useDeferredValue, useRef, useState } from "react";
import { format, formatNumber, useI18n } from "../i18n/index.ts";
import { placeName, tokenName } from "../i18n/names.ts";
import { selectorFor } from "../preview/marks.ts";
import { applyFix, type ContrastFix, findFix } from "../state/fixes.ts";
import {
  type ContrastGroup,
  type ContrastPair,
  isTextPair,
  truncateRatio,
} from "../state/inventory.ts";
import type { ThemeStore } from "../state/store.ts";
import type { Mode, ThemeDoc } from "../state/theme-doc.ts";
import { EmptyState, Segmented } from "../ui/controls.tsx";
import { Contrast, Eye, Search, Warning } from "../ui/icons.tsx";
import { colorOf } from "./colors.ts";

type Filter = "problems" | "all";

export function ContrastView(props: {
  store: ThemeStore;
  doc: ThemeDoc;
  build: BuildResult;
  onShow(pair: ContrastPair, mode: Mode): void;
  groups: ContrastGroup[];
  problems: number;
  checks: number;
  query: string;
  onClearQuery(): void;
}) {
  const { t, lang } = useI18n();
  // Problems first: the view opens on them while there are any.
  const [filter, setFilter] = useState<Filter>(props.problems > 0 ? "problems" : "all");
  const pairCount = props.groups.reduce((sum, g) => sum + g.pairs.length, 0);
  const query = props.query.trim().toLocaleLowerCase();

  const matches = (pair: ContrastPair) =>
    !query ||
    [pair.foreground, pair.background, tokenName(pair.foreground, t), placeName(pair.background, t)]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query);

  const shown = props.groups
    .map((group) => ({
      ...group,
      pairs: group.pairs.filter((p) => (filter === "all" || !p.pass) && matches(p)),
    }))
    .filter((group) => group.pairs.length > 0);

  const ratio = (value: number) => formatNumber(lang, truncateRatio(value), 1);
  const [announcement, setAnnouncement] = useState("");
  const panel = useRef<HTMLDivElement>(null);

  // Fixes are worked out only for the rows on screen, after the newest document has painted, and
  // kept for that document: each one may cost a few real builds.
  const doc = useDeferredValue(props.doc);
  const build = useDeferredValue(props.build);
  const fresh = doc === props.doc && build === props.build;
  const cache = useRef<{ doc: ThemeDoc; fixes: Map<string, ContrastFix | null> } | null>(null);
  if (cache.current?.doc !== doc) cache.current = { doc, fixes: new Map() };
  const fixFor = (pair: ContrastPair, mode: Mode): ContrastFix | null => {
    if (!fresh || pair[mode] >= pair.minimum) return null;
    const fixes = (cache.current as { fixes: Map<string, ContrastFix | null> }).fixes;
    const key = `${pair.foreground}|${pair.background}|${mode}`;
    if (!fixes.has(key)) fixes.set(key, findFix(doc, build, pair, mode));
    return fixes.get(key) ?? null;
  };

  // One change often fixes every failing pair of a token: it is offered once, on its first row.
  const offered = new Set<string>();
  const firstOffer = (fix: ContrastFix) => {
    const key = `${fix.token}|${fix.mode}|${fix.family}|${fix.step}`;
    if (offered.has(key)) return false;
    offered.add(key);
    return true;
  };

  const place = (pair: ContrastPair) => format(t.over, { place: placeName(pair.background, t) });
  const apply = (pair: ContrastPair, fix: ContrastFix) => {
    // A fix was checked against one document; it never lands on another.
    if (props.doc !== doc) return;
    props.store.update((current) => (current === doc ? applyFix(current, fix) : current));
    setAnnouncement(
      format(t.fixed, {
        name: tokenName(pair.foreground, t),
        place: place(pair),
        ratio: ratio(fix.ratio),
      }),
    );
    // The row leaves the list, and the list itself may go: focus stays on the view.
    panel.current?.focus();
  };

  return (
    <div
      ref={panel}
      tabIndex={-1}
      className="view"
      id="view-panel-contrast"
      role="tabpanel"
      aria-labelledby="view-tab-contrast"
    >
      <div className="view-tools">
        <Segmented<Filter>
          label={t.filterLabel}
          small
          value={filter}
          onChange={setFilter}
          options={[
            {
              value: "problems",
              label: t.filterProblems,
              count: props.problems,
              warn: props.problems > 0,
            },
            { value: "all", label: t.filterAll, count: pairCount },
          ]}
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {shown.length === 0 ? (
        query ? (
          <EmptyState
            icon={<Search />}
            title={format(t.noMatch, { query: props.query.trim() })}
            line={t.noMatchPairs}
            action={t.clearSearch}
            onAction={props.onClearQuery}
          />
        ) : (
          <EmptyState
            icon={<Contrast />}
            title={t.noIssues}
            line={format(t.noIssuesLine, { count: props.checks })}
            action={t.seeAll}
            onAction={() => setFilter("all")}
          />
        )
      ) : (
        <div className="view-body">
          {shown.map((group) => (
            <section
              key={group.foreground}
              className="tgroup"
              aria-label={tokenName(group.foreground, t)}
            >
              <div className="tgroup-head ct-cols">
                <h3>{tokenName(group.foreground, t)}</h3>
                <span>{t.light}</span>
                <span>{t.dark}</span>
                <span>{t.minimum}</span>
              </div>
              {group.pairs.map((pair) => (
                <div key={pair.background} className="trow ct-cols">
                  <span className="tname">
                    <span>{place(pair)}</span>
                    {!pair.pass && (
                      <span className="ct-actions">
                        {(["light", "dark"] as const).map((mode) => {
                          const fix = fixFor(pair, mode);
                          if (!fix || !firstOffer(fix)) return null;
                          const words = { step: fix.step, mode: t.modeWords[mode] };
                          return (
                            <button
                              key={mode}
                              type="button"
                              className="btn btn-solid btn-sm"
                              aria-label={format(t.useStepFull, {
                                ...words,
                                name: tokenName(fix.token, t),
                              })}
                              onClick={() => apply(pair, fix)}
                            >
                              {format(t.useStep, words)}
                            </button>
                          );
                        })}
                        {selectorFor(pair.foreground, pair.background) && (
                          <button
                            type="button"
                            className="btn btn-neutral btn-sm"
                            aria-label={format(t.showInPreview, {
                              name: tokenName(pair.foreground, t),
                              place: place(pair),
                            })}
                            onClick={() =>
                              props.onShow(pair, pair.light < pair.minimum ? "light" : "dark")
                            }
                          >
                            <Eye />
                            {t.show}
                          </button>
                        )}
                      </span>
                    )}
                  </span>
                  {(["light", "dark"] as const).map((mode) => {
                    const passes = pair[mode] >= pair.minimum;
                    const style = {
                      "--fg": colorOf(props.build, pair.foreground, mode),
                      "--bg": colorOf(props.build, pair.background, mode),
                      "--canvas": colorOf(props.build, "color.bg.canvas", mode),
                    } as CSSProperties;
                    return (
                      <span key={mode} className="ct-cell">
                        <span
                          className={isTextPair(pair.minimum) ? "sample" : "sample sample-mark"}
                          style={style}
                          aria-hidden="true"
                        >
                          {isTextPair(pair.minimum) ? "Aa" : <i />}
                        </span>
                        <span className={passes ? "ratio" : "ratio ratio-bad"}>
                          {!passes && <Warning />}
                          {ratio(pair[mode])}
                        </span>
                      </span>
                    );
                  })}
                  <span className="ratio">{formatNumber(lang, pair.minimum, 1)}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
