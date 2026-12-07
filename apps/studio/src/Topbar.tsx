import { type Lang, useI18n } from "./i18n/index.ts";
import type { ViewMode } from "./state/location.ts";
import type { ThemeStore } from "./state/store.ts";
import { rename, type ThemeDoc } from "./state/theme-doc.ts";
import { Segmented } from "./ui/controls.tsx";
import { Columns, Download, Globe, LinkIcon, Mark, Moon, Redo, Sun, Undo } from "./ui/icons.tsx";

export function Topbar(props: {
  store: ThemeStore;
  doc: ThemeDoc;
  canUndo: boolean;
  canRedo: boolean;
  mode: ViewMode;
  onMode(mode: ViewMode): void;
  onLang(lang: Lang): void;
  onShare(): void;
  onExport(): void;
}) {
  const { lang, t } = useI18n();
  const { store, doc } = props;

  return (
    <header className="topbar">
      <div className="brand">
        <Mark />
        <span className="brand-name">design-bedrock</span>
        <span className="brand-sub">Studio</span>
      </div>
      <span className="vr" aria-hidden="true" />
      <input
        className="theme-name"
        aria-label={t.themeName}
        value={doc.name}
        maxLength={80}
        spellCheck={false}
        onChange={(e) => {
          const name = e.currentTarget.value;
          store.update((d) => rename(d, name), "rename");
        }}
        onBlur={(e) => {
          store.endGesture();
          if (!e.currentTarget.value.trim()) store.update((d) => rename(d, t.untitled));
        }}
      />
      <span className="spacer" />
      <div className="group">
        <button
          type="button"
          className="icon-btn"
          aria-label={t.undo}
          title={t.undo}
          disabled={!props.canUndo}
          onClick={() => store.undo()}
        >
          <Undo />
        </button>
        <button
          type="button"
          className="icon-btn wide"
          aria-label={t.redo}
          title={t.redo}
          disabled={!props.canRedo}
          onClick={() => store.redo()}
        >
          <Redo />
        </button>
      </div>
      <span className="vr wide" aria-hidden="true" />
      <Segmented<ViewMode>
        label={t.mode}
        iconsOnPhone
        value={props.mode}
        options={[
          { value: "light", label: t.light, icon: <Sun /> },
          { value: "dark", label: t.dark, icon: <Moon /> },
          { value: "both", label: t.both, icon: <Columns /> },
        ]}
        onChange={props.onMode}
      />
      <button
        type="button"
        className="btn btn-ghost lang"
        aria-label={`${t.language}: ${t.switchLanguage}`}
        onClick={() => props.onLang(lang === "es" ? "en" : "es")}
      >
        <Globe />
        <span>{lang === "es" ? "ES" : "EN"}</span>
      </button>
      <button
        type="button"
        className="btn btn-ghost iconable"
        aria-label={t.share}
        title={`${t.share}  L`}
        aria-keyshortcuts="L"
        onClick={props.onShare}
      >
        <LinkIcon />
        <span className="label">{t.share}</span>
      </button>
      <button
        type="button"
        className="btn btn-solid iconable"
        aria-label={t.exportAction}
        title={`${t.exportAction}  E`}
        aria-keyshortcuts="E"
        onClick={props.onExport}
      >
        <Download />
        <span className="label">{t.exportAction}</span>
      </button>
    </header>
  );
}
