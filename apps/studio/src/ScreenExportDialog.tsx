import type { ScreenDocument } from "@design-bedrock/specs";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  CodeBlock,
  CopyButton,
  downloadExportFile,
  FileRow,
  formatExportSize,
} from "./ExportParts.tsx";
import { format, useI18n } from "./i18n/index.ts";
import { agentsText, documentFile, htmlFile, reactFile } from "./state/screen-export.ts";
import { Segmented } from "./ui/controls.tsx";
import { Close, Download } from "./ui/icons.tsx";

export type ScreenExportTab = "document" | "html" | "react" | "agents";

export function ScreenExportDialog(props: {
  open: boolean;
  onClose(): void;
  screen: ScreenDocument;
}) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<ScreenExportTab>("document");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedBackdrop = useRef(false);
  const { open, screen } = props;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      element.querySelector<HTMLElement>('.dialog-tabs [aria-checked="true"]')?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  const shell = {
    ref: dialog,
    className: "dialog",
    "aria-labelledby": titleId,
    onClose: props.onClose,
  };
  if (!open) return <dialog {...shell} />;

  const doc = documentFile(screen);
  const html = htmlFile(screen);
  const react = reactFile(screen);
  const agents = agentsText(screen);
  const size = (text: string) => formatExportSize(text, lang, t.bytes, t.kilobytes);

  const downloadable =
    tab === "document" ? doc : tab === "html" ? html : tab === "react" ? react : null;
  const copyText = downloadable ? downloadable.text : agents;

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
          <h2 id={titleId}>{t.exportScreen}</h2>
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
          <Segmented<ScreenExportTab>
            label={t.exportTabsLabel}
            value={tab}
            onChange={setTab}
            options={(["document", "html", "react", "agents"] as const).map((value) => ({
              value,
              label: t.screenTabs[value],
            }))}
          />
        </div>
        <div className="dialog-body">
          {tab === "document" && (
            <>
              <FileRow name={doc.name} line={format(t.documentLine, { size: size(doc.text) })} />
              <pre className="code">{doc.text}</pre>
            </>
          )}
          {tab === "html" && (
            <>
              <FileRow name={html.name} line={format(t.htmlLine, { size: size(html.text) })} />
              <pre className="code">{html.text}</pre>
            </>
          )}
          {tab === "react" && (
            <>
              <FileRow name={react.name} line={format(t.reactLine, { size: size(react.text) })} />
              <pre className="code">{react.text}</pre>
            </>
          )}
          {tab === "agents" && (
            <CodeBlock title={t.screenTabs.agents} note={t.agentsLine} text={agents} />
          )}
        </div>
        <footer className="dialog-foot">
          <span className="status" />
          <span className="dialog-actions">
            {downloadable && (
              <button
                type="button"
                className="btn btn-neutral"
                onClick={() => downloadExportFile(downloadable)}
              >
                <Download />
                <span>{t.download}</span>
              </button>
            )}
            <CopyButton text={copyText} label={t.copy} />
          </span>
        </footer>
      </div>
    </dialog>
  );
}
