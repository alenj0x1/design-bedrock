import type { BuildResult } from "@design-bedrock/tokens";
import type { CSSProperties } from "react";
import { useState } from "react";
import { format, formatNumber, useI18n } from "../i18n/index.ts";
import { placeName, tokenName } from "../i18n/names.ts";
import {
  type ContrastGroup,
  type ContrastPair,
  isTextPair,
  truncateRatio,
} from "../state/inventory.ts";
import { EmptyState, Segmented } from "../ui/controls.tsx";
import { Contrast, Search, Warning } from "../ui/icons.tsx";
import { colorOf } from "./colors.ts";

type Filter = "problems" | "all";

export function ContrastView(props: {
  build: BuildResult;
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

  return (
    <div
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
                    {format(t.over, { place: placeName(pair.background, t) })}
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
