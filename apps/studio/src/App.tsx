import { buildTheme } from "@design-bedrock/tokens";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ExportDialog, type ExportTab } from "./ExportDialog.tsx";
import { format, I18n, type Lang, MESSAGES } from "./i18n/index.ts";
import { Panel } from "./panel/Panel.tsx";
import { ScreenExportDialog } from "./ScreenExportDialog.tsx";
import { Stage } from "./Stage.tsx";
import {
  hasTheme,
  type OpenFailure,
  type PreviewView,
  readTheme,
  readView,
  save,
  type ViewMode,
  writeFragment,
} from "./state/location.ts";
import { FIRST_SCREEN, type ThemeStore } from "./state/store.ts";
import { Topbar } from "./Topbar.tsx";
import { Alert, Close } from "./ui/icons.tsx";

/** Safari and Chrome throttle history updates; the address bar follows half a second after edits. */
const URL_DELAY = 500;

export function App(props: {
  store: ThemeStore;
  initialMode: ViewMode;
  initialView: PreviewView;
  initialLang: Lang;
  failure: OpenFailure | null;
}) {
  const { store } = props;
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const [mode, setMode] = useState(props.initialMode);
  const [lang, setLang] = useState(props.initialLang);
  const [view, setView] = useState(props.initialView);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failure, setFailure] = useState(props.failure);
  const [buildMs, setBuildMs] = useState<number | null>(null);
  const t = MESSAGES[lang];

  // The panel's palettes and the contrast summary never hold back the control being moved.
  const deferredDoc = useDeferredValue(state.doc);
  const build = useMemo(() => {
    try {
      return buildTheme(deferredDoc);
    } catch {
      return null;
    }
  }, [deferredDoc]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang, t]);

  // The chrome follows Light and Dark; Both leaves it to the system.
  useEffect(() => {
    const root = document.documentElement;
    if (mode === "both") delete root.dataset.bdMode;
    else root.dataset.bdMode = mode;
  }, [mode]);

  const sharedScreen =
    view === "screens" || state.screen !== FIRST_SCREEN ? state.screen : undefined;

  useEffect(() => {
    // Each copy names the address it was saved at, so a reload knows which of the two is newer.
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const fragment = await writeFragment(state.doc, { view, mode, lang }, sharedScreen);
        if (cancelled) return;
        if (fragment !== location.hash) history.replaceState(null, "", fragment);
      } catch {
        // A theme too big for a link still lives in this browser; the address bar keeps the last one.
      }
      if (!cancelled) {
        save({ doc: state.doc, screen: state.screen, mode, lang, hash: location.hash });
      }
    }, URL_DELAY);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [state.doc, state.screen, sharedScreen, view, mode, lang]);

  // Every edit is kept in this browser at once, with the address it was made at, so closing or
  // reloading the tab within the delay keeps it: a write made while the page goes can be lost.
  const shown = useRef({ mode, lang });
  shown.current = { mode, lang };
  useEffect(() => {
    const flush = () => {
      const current = store.getState();
      save({
        doc: current.doc,
        screen: current.screen,
        ...shown.current,
        hash: location.hash,
      });
    };
    const unsubscribe = store.subscribe(flush);
    window.addEventListener("pagehide", flush);
    return () => {
      unsubscribe();
      window.removeEventListener("pagehide", flush);
    };
  }, [store]);

  // A link pasted into the address bar of an open Studio. Decoding is async, so only the newest
  // link is applied.
  useEffect(() => {
    let latest = 0;
    const onHash = async () => {
      const hash = location.hash;
      const view = readView(hash);
      if (view.view) setView(view.view);
      if (view.mode) setMode(view.mode);
      if (view.lang) setLang(view.lang);
      if (!hasTheme(hash)) return;
      const ticket = ++latest;
      const result = await readTheme(hash);
      if (ticket !== latest) return;
      if ("failure" in result) {
        setFailure(result.failure);
        return;
      }
      setFailure(null);
      const current = store.getState();
      const docChanged = JSON.stringify(result.doc) !== JSON.stringify(current.doc);
      const screenChanged =
        result.screen !== undefined &&
        JSON.stringify(result.screen) !== JSON.stringify(current.screen);
      if (docChanged || screenChanged) store.reset(result.doc, result.screen);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [store]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea")) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        store.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);

  const [exporting, setExporting] = useState(false);
  const [exportTab, setExportTab] = useState<ExportTab>("theme");
  const [exportingScreen, setExportingScreen] = useState(false);
  const openExport = useCallback((tab?: ExportTab) => {
    if (tab) setExportTab(tab);
    setExporting(true);
  }, []);

  // E opens Export on its last tab and L opens it on the link, unless the person is typing.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable], dialog")) return;
      const key = event.key.toLowerCase();
      if (key !== "e" && key !== "l") return;
      event.preventDefault();
      openExport(key === "l" ? "link" : undefined);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openExport]);

  const failed = build?.contrast.filter((r) => !r.pass).length ?? 0;
  const checks = build?.contrast.length ?? 0;

  return (
    <I18n.Provider value={{ lang, t }}>
      <Topbar
        store={store}
        doc={state.doc}
        canUndo={state.canUndo}
        canRedo={state.canRedo}
        mode={mode}
        onMode={setMode}
        onLang={setLang}
        onShare={() => openExport("link")}
        onExport={() => openExport()}
      />
      <main className="main">
        <Panel
          store={store}
          doc={state.doc}
          build={build}
          reducedMotion={reducedMotion}
          onReducedMotion={setReducedMotion}
        />
        <div className="stage-wrap">
          {failure && (
            <div className="banner" role="alert">
              <Alert />
              <div className="banner-text">
                <b>{t.linkFailed}</b>
                <span>{t.linkReasons[failure.code] ?? failure.code}</span>
                <code lang="en">{failure.detail.slice(0, 300)}</code>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={t.dismiss}
                onClick={() => setFailure(null)}
              >
                <Close />
              </button>
            </div>
          )}
          <Stage
            store={store}
            doc={state.doc}
            screen={state.screen}
            build={build}
            view={view}
            onView={setView}
            mode={mode}
            onMode={setMode}
            reducedMotion={reducedMotion}
            onApplied={setBuildMs}
            onExportScreen={() => setExportingScreen(true)}
          />
          <footer className="statusbar" aria-live="polite">
            <span className={failed ? "status-bad" : "status-ok"}>
              {failed
                ? format(t.contrastSome, { failed, count: checks })
                : format(t.contrastAll, { count: checks })}
            </span>
            {buildMs !== null && <span>{format(t.buildTime, { ms: buildMs })}</span>}
          </footer>
        </div>
      </main>
      <ExportDialog
        open={exporting}
        tab={exportTab}
        onTab={setExportTab}
        onClose={() => setExporting(false)}
        onReview={() => {
          setExporting(false);
          setView("contrast");
        }}
        doc={state.doc}
        screen={sharedScreen}
        build={build}
        view={view}
        mode={mode}
        lang={lang}
      />
      <ScreenExportDialog
        open={exportingScreen}
        screen={state.screen}
        onClose={() => setExportingScreen(false)}
      />
    </I18n.Provider>
  );
}
