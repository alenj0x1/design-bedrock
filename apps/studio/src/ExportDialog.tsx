import type { BuildResult } from "@design-bedrock/tokens";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { format, formatNumber, type Lang, useI18n } from "./i18n/index.ts";
import { byteLength, codeSnippets, cssFile, type ExportFile, themeFile } from "./state/export.ts";
import { type PreviewView, type ViewMode, writeFragment } from "./state/location.ts";
import type { ThemeDoc } from "./state/theme-doc.ts";
import { Segmented, Switch } from "./ui/controls.tsx";
import {
  Check,
  Close,
  Copy,
  Download,
  Eye,
  FileIcon,
  LinkIcon,
  Lock,
  Warning,
} from "./ui/icons.tsx";

export type ExportTab = "theme" | "css" | "code" | "link";

/** Long links get cut by some chats and mail clients; a prudent threshold, not a standard. */
const LONG_LINK = 2000;

function download(file: ExportFile) {
  // Made in the browser: nothing is uploaded, and the link is released at once.
  const url = URL.createObjectURL(new Blob([file.text], { type: file.type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Some browsers read the blob after click() returns; give them time before releasing it.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}

/** A button that says "Copied" in place for a moment; never a separate toast. */
function CopyButton(props: {
  text: string;
  label: string;
  icon?: ReactNode;
  className?: string;
  iconOnly?: boolean;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const shown = copied ? t.copied : props.label;
  const empty = props.text === "";
  return (
    <button
      type="button"
      className={props.className ?? "btn btn-solid"}
      aria-label={props.iconOnly ? shown : undefined}
      aria-disabled={empty || undefined}
      title={props.iconOnly ? shown : undefined}
      onClick={async () => {
        if (empty) return;
        try {
          await navigator.clipboard.writeText(props.text);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check /> : (props.icon ?? <Copy />)}
      {!props.iconOnly && <span>{shown}</span>}
      <span className="sr-only" aria-live="polite">
        {copied ? t.copied : ""}
      </span>
    </button>
  );
}

export function ExportDialog(props: {
  open: boolean;
  tab: ExportTab;
  onTab(tab: ExportTab): void;
  onClose(): void;
  onReview(): void;
  doc: ThemeDoc;
  build: BuildResult | null;
  view: PreviewView;
  mode: ViewMode;
  lang: Lang;
}) {
  const { t, lang } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [includeView, setIncludeView] = useState(true);
  const [link, setLink] = useState("");
  const [linkFailed, setLinkFailed] = useState(false);
  // A backdrop click closes only when the press also started on the backdrop, not in a text selection.
  const pressedBackdrop = useRef(false);
  const { doc, build, open } = props;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // Start on the chosen tab rather than on the close button.
      element.querySelector<HTMLElement>('.dialog-tabs [aria-checked="true"]')?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let current = true;
    const view = includeView ? { view: props.view, mode: props.mode, lang: props.lang } : undefined;
    writeFragment(doc, view).then(
      (fragment) => {
        if (!current) return;
        const url = new URL(location.href);
        url.hash = fragment;
        setLink(url.href);
        setLinkFailed(false);
      },
      () => {
        if (!current) return;
        setLink("");
        setLinkFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [open, doc, includeView, props.view, props.mode, props.lang]);

  const size = (text: string) => {
    const bytes = byteLength(text);
    return bytes < 1024
      ? format(t.bytes, { count: bytes })
      : format(t.kilobytes, { count: formatNumber(lang, bytes / 1024, 1) });
  };
  const shell = {
    ref: dialog,
    className: "dialog",
    "aria-labelledby": titleId,
    onClose: props.onClose,
  };
  // Closed, the dialog renders empty: no file text is made on every edit.
  if (!open) return <dialog {...shell} />;

  const theme = themeFile(doc);
  const css = build ? cssFile(build) : null;
  const code = codeSnippets(doc);
  const problems = build?.contrast.filter((r) => !r.pass).length ?? 0;
  const viewName = t.views[props.view];

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a modal dialog natively; the click only adds the backdrop.
    <dialog
      {...shell}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === dialog.current;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === dialog.current) props.onClose();
        pressedBackdrop.current = false;
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-head">
          <h2 id={titleId}>{t.exportTitle}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t.closeDialog}
            title={t.closeDialog}
            onClick={props.onClose}
          >
            <Close />
          </button>
        </header>
        <div className="dialog-tabs">
          <Segmented<ExportTab>
            label={t.exportTabsLabel}
            value={props.tab}
            onChange={props.onTab}
            options={(["theme", "css", "code", "link"] as const).map((value) => ({
              value,
              label: t.exportTabs[value],
            }))}
          />
        </div>
        <div className="dialog-body">
          {props.tab === "theme" && (
            <>
              <FileRow
                name={theme.name}
                line={format(t.themeFileLine, { size: size(theme.text) })}
              />
              <pre className="code">{theme.text}</pre>
            </>
          )}
          {props.tab === "css" && css && build && (
            <>
              <FileRow
                name={css.name}
                line={format(t.cssFileLine, {
                  count: Object.keys(build.json.tokens).length,
                  size: size(css.text),
                })}
              />
              <pre className="code">{css.text}</pre>
            </>
          )}
          {props.tab === "code" && (
            <>
              <CodeBlock
                title={t.codeCli}
                note={format(t.codeCliNote, { file: theme.name })}
                text={code.cli}
              />
              <CodeBlock title={t.codeCss} text={code.css} />
            </>
          )}
          {props.tab === "link" && (
            <>
              <label className="link-field">
                <LinkIcon />
                <span className="sr-only">{t.linkLabel}</span>
                <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
              </label>
              {linkFailed && (
                <p className="dialog-note">
                  <Warning />
                  {t.linkTooBig}
                </p>
              )}
              {link.length > LONG_LINK && (
                <p className="dialog-note">
                  <Warning />
                  {t.linkLong}
                </p>
              )}
              <div className="info-row">
                <span className="info-icon">
                  <Eye />
                </span>
                <Switch
                  label={t.includeView}
                  description={
                    includeView
                      ? format(t.opensOn, { view: viewName, mode: t.modeLong[props.mode] })
                      : t.opensDefault
                  }
                  checked={includeView}
                  onChange={setIncludeView}
                />
              </div>
              <div className="info-row">
                <span className="info-icon">
                  <Lock />
                </span>
                <span className="opt-label">
                  {t.linkOnly}
                  <span className="opt-desc">{t.linkOnlyLine}</span>
                </span>
              </div>
            </>
          )}
        </div>
        <footer className="dialog-foot">
          <span className={problems ? "status status-warn" : "status"}>
            {build && (
              <>
                {problems ? <Warning /> : <Check />}
                <span>
                  {problems === 0
                    ? t.passesStrict
                    : problems === 1
                      ? t.failsStrictOne
                      : format(t.failsStrict, { count: problems })}
                </span>
                {problems > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={props.onReview}>
                    {t.review}
                  </button>
                )}
              </>
            )}
          </span>
          {(props.tab === "theme" || props.tab === "css") && (
            <span className="dialog-actions">
              <button
                type="button"
                className="btn btn-neutral"
                onClick={() => {
                  const file = props.tab === "theme" ? theme : css;
                  if (file) download(file);
                }}
              >
                <Download />
                <span>{t.download}</span>
              </button>
              <CopyButton text={(props.tab === "theme" ? theme : css)?.text ?? ""} label={t.copy} />
            </span>
          )}
          {props.tab === "link" && (
            <span className="dialog-actions">
              <CopyButton text={link} label={t.copyLink} icon={<LinkIcon />} />
            </span>
          )}
        </footer>
      </div>
    </dialog>
  );
}

function FileRow(props: { name: string; line: string }) {
  return (
    <div className="file-row">
      <span className="info-icon">
        <FileIcon />
      </span>
      <span className="opt-label">
        {props.name}
        <span className="opt-desc">{props.line}</span>
      </span>
    </div>
  );
}

function CodeBlock(props: { title: string; note?: string; text: string }) {
  const { t } = useI18n();
  return (
    <section className="code-block">
      <div className="code-head">
        <span className="opt-label">
          {props.title}
          {props.note && <span className="opt-desc">{props.note}</span>}
        </span>
        <CopyButton
          text={props.text}
          label={format(t.copyBlock, { name: props.title })}
          className="icon-btn"
          iconOnly
        />
      </div>
      <pre className="code">{props.text}</pre>
    </section>
  );
}
