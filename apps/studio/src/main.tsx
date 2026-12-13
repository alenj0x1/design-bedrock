import "virtual:bedrock-base.css";
import "./studio.css";
import "./views/views.css";
import "./export.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { MESSAGES, preferredLang } from "./i18n/index.ts";
import { linkWins, loadSaved, type OpenFailure, readTheme, readView } from "./state/location.ts";
import { ThemeStore } from "./state/store.ts";
import { newDoc, type ThemeDoc } from "./state/theme-doc.ts";

// Pages cannot send frame-ancestors, so the Studio refuses to run inside another site's frame.
if (window.top !== window.self) {
  throw new Error("The Studio does not run inside a frame");
}

async function start() {
  const saved = loadSaved();
  const view = readView(location.hash);
  const lang = view.lang ?? saved.lang ?? preferredLang();
  let doc: ThemeDoc = saved.doc ?? newDoc(MESSAGES[lang].untitled);
  let failure: OpenFailure | null = null;
  if (linkWins(saved, location.hash)) {
    const result = await readTheme(location.hash);
    if ("failure" in result) failure = result.failure;
    else doc = result.doc;
  }
  const root = document.getElementById("root");
  if (!root) return;
  createRoot(root).render(
    <StrictMode>
      <App
        store={new ThemeStore(doc)}
        initialMode={view.mode ?? saved.mode ?? "light"}
        initialView={view.view ?? "components"}
        initialLang={lang}
        failure={failure}
      />
    </StrictMode>,
  );
}

void start();
