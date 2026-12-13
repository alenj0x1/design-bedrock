import type { ScreenDocument } from "@design-bedrock/specs";
import type { BuildResult } from "@design-bedrock/tokens";
import { useEffect, useMemo, useRef, useState } from "react";
import { format, useI18n } from "./i18n/index.ts";
import { placeName, tokenName } from "./i18n/names.ts";
import {
  type MarkPair,
  type PreviewMode,
  readFromPreview,
  type ToPreview,
} from "./preview/protocol.ts";
import { contrastGroups } from "./state/inventory.ts";
import type { PreviewView, ViewMode } from "./state/location.ts";
import type { ThemeStore } from "./state/store.ts";
import type { ThemeDoc } from "./state/theme-doc.ts";
import { Tabs } from "./ui/controls.tsx";
import { Close, Eye, Search } from "./ui/icons.tsx";
import { ContrastView } from "./views/ContrastView.tsx";
import { ScreensView } from "./views/ScreensView.tsx";
import { TokensView } from "./views/TokensView.tsx";

// Next to the Studio page; Vite would hash an HTML file named through import.meta.url.
const PREVIEW_URL = new URL("preview.html", document.baseURI).href;

/**
 * The preview runs in an iframe sandboxed without allow-same-origin: an opaque origin that cannot
 * reach the Studio's page, storage or cookies. Vite's dev server does not answer opaque origins,
 * so the sandbox applies to the built site, which is what the end-to-end tests check.
 */
const SANDBOX = import.meta.env.PROD ? "allow-scripts" : undefined;

export function Stage(props: {
  store: ThemeStore;
  doc: ThemeDoc;
  screen: ScreenDocument;
  build: BuildResult | null;
  view: PreviewView;
  onView(view: PreviewView): void;
  mode: ViewMode;
  onMode(mode: ViewMode): void;
  reducedMotion: boolean;
  onApplied(ms: number): void;
  onExportScreen(): void;
}) {
  const { t } = useI18n();
  const [marked, setMarked] = useState<{
    pair: { foreground: string; background: string };
    mode: PreviewMode;
  } | null>(null);
  // A mark shows the theme it was made for: any change of the theme clears it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the document is the trigger.
  useEffect(() => setMarked(null), [props.doc]);
  useEffect(() => {
    if (!marked) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMarked(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [marked]);
  const { view, build } = props;
  const [queries, setQueries] = useState<Record<PreviewView, string>>({
    components: "",
    screens: "",
    tokens: "",
    contrast: "",
  });
  const modes: PreviewMode[] = props.mode === "both" ? ["light", "dark"] : [props.mode];
  const groups = useMemo(() => (build ? contrastGroups(build.contrast) : []), [build]);
  const problems = groups.reduce((sum, g) => sum + g.pairs.filter((p) => !p.pass).length, 0);
  const [searching, setSearching] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchable = view === "tokens" || view === "contrast";
  const query = queries[view];
  const setQuery = (value: string) => setQueries((q) => ({ ...q, [view]: value }));
  const placeholder = view === "tokens" ? t.searchTokens : t.searchPairs;

  return (
    <section className="stage" aria-label={t.preview}>
      <div className={searching && searchable ? "stage-bar searching" : "stage-bar"}>
        <Tabs<PreviewView>
          label={t.viewsLabel}
          idPrefix="view"
          value={view}
          onChange={props.onView}
          options={[
            { value: "components", label: t.views.components },
            { value: "screens", label: t.views.screens },
            { value: "tokens", label: t.views.tokens },
            { value: "contrast", label: t.views.contrast, count: problems, warn: true },
          ]}
        />
        {searchable && (
          <div className="stage-tools">
            <label className="search">
              <Search />
              <input
                ref={searchInput}
                type="search"
                placeholder={placeholder}
                aria-label={placeholder}
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Escape") return;
                  setQuery("");
                  setSearching(false);
                }}
                onBlur={() => query === "" && setSearching(false)}
              />
            </label>
            {/* On a phone the field opens over the tabs. */}
            <button
              type="button"
              className="icon-btn search-btn"
              aria-label={placeholder}
              aria-expanded={searching}
              onClick={() => {
                setSearching(true);
                requestAnimationFrame(() => searchInput.current?.focus());
              }}
            >
              <Search />
            </button>
          </div>
        )}
      </div>
      {/* Always present, so the panes keep their row; empty when nothing is marked. */}
      <div className="mark-slot">
        {marked && view === "components" && (
          <div className="mark-bar" role="status">
            <Eye />
            <span>
              {format(t.marking, {
                name: tokenName(marked.pair.foreground, t),
                place: format(t.over, { place: placeName(marked.pair.background, t) }),
                mode: t.modeWords[marked.mode],
              })}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label={t.clearMark}
              title={t.clearMark}
              onClick={() => setMarked(null)}
            >
              <Close />
            </button>
          </div>
        )}
      </div>
      <div
        className={view === "screens" ? "stage-body screens-open" : "stage-body"}
        hidden={view !== "components" && view !== "screens"}
      >
        {view === "screens" && (
          <ScreensView store={props.store} screen={props.screen} onExport={props.onExportScreen} />
        )}
        <div
          className={props.mode === "both" ? "panes both" : "panes"}
          id="view-panel-components"
          role="tabpanel"
          aria-labelledby={view === "screens" ? "view-tab-screens" : "view-tab-components"}
          hidden={view !== "components" && view !== "screens"}
        >
          {modes.map((mode) => (
            <Frame
              key={mode}
              doc={props.doc}
              screen={view === "screens" ? props.screen : null}
              mode={mode}
              labelled={props.mode === "both"}
              mark={view === "components" && marked?.mode === mode ? marked.pair : null}
              reducedMotion={props.reducedMotion}
              onApplied={props.onApplied}
            />
          ))}
        </div>
      </div>
      {view === "tokens" && build && (
        <TokensView
          store={props.store}
          doc={props.doc}
          build={build}
          query={query}
          onClearQuery={() => setQuery("")}
        />
      )}
      {view === "contrast" && build && (
        <ContrastView
          store={props.store}
          doc={props.doc}
          build={build}
          onShow={(pair, mode) => {
            setMarked({ pair: { foreground: pair.foreground, background: pair.background }, mode });
            if (props.mode !== "both" && props.mode !== mode) props.onMode(mode);
            props.onView("components");
          }}
          groups={groups}
          problems={problems}
          checks={build.contrast.length}
          query={query}
          onClearQuery={() => setQuery("")}
        />
      )}
    </section>
  );
}

function Frame(props: {
  doc: ThemeDoc;
  screen: ScreenDocument | null;
  mode: PreviewMode;
  labelled: boolean;
  mark: MarkPair;
  reducedMotion: boolean;
  onApplied(ms: number): void;
}) {
  const { lang, t } = useI18n();
  const frame = useRef<HTMLIFrameElement>(null);
  // Counts "ready" messages, so a frame that reloads gets the theme again.
  const [ready, setReady] = useState(0);
  const [shown, setShown] = useState(false);
  const seq = useRef(0);
  const pending = useRef(0);
  const onApplied = useRef(props.onApplied);
  onApplied.current = props.onApplied;

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // A sandboxed frame's origin is "null", so the source is what identifies it.
      if (event.source !== frame.current?.contentWindow) return;
      const message = readFromPreview(event.data);
      if (message?.type === "ready") setReady((count) => count + 1);
      if (message?.type === "applied" && message.seq === seq.current) {
        setShown(true);
        onApplied.current(message.ms);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // At most one build per frame, always with the newest document.
  useEffect(() => {
    if (ready === 0) return;
    cancelAnimationFrame(pending.current);
    pending.current = requestAnimationFrame(() => {
      seq.current += 1;
      const message: ToPreview = {
        type: "theme",
        seq: seq.current,
        doc: props.doc,
        mode: props.mode,
        lang,
        reducedMotion: props.reducedMotion,
      };
      // An opaque origin cannot be named as a target; the theme is not secret.
      frame.current?.contentWindow?.postMessage(message, "*");
    });
    return () => cancelAnimationFrame(pending.current);
  }, [ready, props.doc, props.mode, props.reducedMotion, lang]);

  // The mark goes on its own: drawing it never rebuilds the theme.
  const { foreground, background } = props.mark ?? {};
  useEffect(() => {
    if (ready === 0) return;
    const pair = foreground && background ? { foreground, background } : null;
    const message: ToPreview = { type: "mark", pair };
    frame.current?.contentWindow?.postMessage(message, "*");
  }, [ready, foreground, background]);

  useEffect(() => {
    if (ready === 0) return;
    const message: ToPreview = {
      type: "screen",
      document: props.screen as unknown as Record<string, unknown> | null,
    };
    frame.current?.contentWindow?.postMessage(message, "*");
  }, [ready, props.screen]);

  return (
    <iframe
      ref={frame}
      className={shown ? "frame" : "frame loading"}
      src={PREVIEW_URL}
      sandbox={SANDBOX}
      title={props.labelled ? (props.mode === "light" ? t.previewLight : t.previewDark) : t.preview}
      referrerPolicy="no-referrer"
      // A "ready" sent before the listener above existed is lost; by load the frame listens.
      onLoad={() => setReady((count) => count + 1)}
    />
  );
}
