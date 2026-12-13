import { type ReactNode, useEffect, useState } from "react";
import { format, formatNumber, type Lang, useI18n } from "./i18n/index.ts";
import { byteLength, type ExportFile } from "./state/export.ts";
import { Check, Copy, FileIcon } from "./ui/icons.tsx";

export function downloadExportFile(file: ExportFile) {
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

export function formatExportSize(text: string, lang: Lang, bytesWord: string, kbWord: string) {
  const bytes = byteLength(text);
  return bytes < 1024
    ? format(bytesWord, { count: bytes })
    : format(kbWord, { count: formatNumber(lang, bytes / 1024, 1) });
}

/** A button that says "Copied" in place for a moment; never a separate toast. */
export function CopyButton(props: {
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

export function FileRow(props: { name: string; line: string }) {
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

export function CodeBlock(props: { title: string; note?: string; text: string }) {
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
