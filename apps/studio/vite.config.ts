import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { buildTheme } from "../../packages/tokens/src/index.ts";
import { joinStylesheets, previewCss } from "./plugins/preview-css.ts";

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The Studio's own chrome always uses the built-in theme, compiled when the site is built. */
function baseTokens(): Plugin {
  const id = "virtual:bedrock-base.css";
  return {
    name: "bedrock-base-tokens",
    resolveId: (name) => (name === id ? `\0${id}` : undefined),
    load: (name) => (name === `\0${id}` ? buildTheme().css : undefined),
  };
}

/**
 * The component stylesheets of @design-bedrock/css, from source, as one file for the preview only:
 * a copy in which hover, press and focus can be forced on a component to show every state at once,
 * and reduced motion can be turned on (see plugins/preview-css.ts).
 */
function previewComponents(): Plugin {
  const id = "virtual:bedrock-preview.css";
  const folder = source("../../packages/css/src/");
  return {
    name: "bedrock-preview-components",
    resolveId: (name) => (name === id ? `\0${id}` : undefined),
    load(name) {
      if (name !== `\0${id}`) return undefined;
      const files = new Map<string, string>();
      for (const file of readdirSync(folder).filter((f) => f.endsWith(".css"))) {
        this.addWatchFile(`${folder}${file}`);
        files.set(file, readFileSync(`${folder}${file}`, "utf8"));
      }
      return previewCss(joinStylesheets(files));
    },
  };
}

/**
 * Content Security Policy for the built pages. GitHub Pages sets no headers, so it goes in a
 * <meta>. The dev server injects inline styles, so it is only added to the build. Fonts come only
 * from the site's own files (public/fonts), never from another origin.
 */
function contentSecurityPolicy(): Plugin {
  const common = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ];
  const policies: Record<string, string> = {
    "index.html": [...common, "frame-src 'self'", "worker-src 'none'"].join("; "),
    "preview.html": [...common, "frame-src 'none'"].join("; "),
  };
  return {
    name: "bedrock-csp",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        const page = context.path.replace(/^\//, "");
        const policy = policies[page];
        if (!policy) throw new Error(`No Content Security Policy for ${page}`);
        return html.replace(
          "<head>",
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`,
        );
      },
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), baseTokens(), previewComponents(), contentSecurityPolicy()],
  resolve: {
    alias: {
      "@design-bedrock/tokens": source("../../packages/tokens/src/index.ts"),
      "@design-bedrock/link": source("../../packages/link/src/index.ts"),
      "@design-bedrock/specs": source("../../packages/specs/src/index.ts"),
      "@design-bedrock/core": source("../../packages/core/src/index.ts"),
      "@design-bedrock/vanilla": source("../../packages/vanilla/src/index.ts"),
    },
  },
  build: {
    target: "es2023",
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { studio: source("index.html"), preview: source("preview.html") },
    },
  },
  // The sandboxed preview has an opaque origin, so its module scripts are fetched with
  // `Origin: null`. Only the preview server (the built files) answers them; the dev server
  // keeps its localhost-only CORS.
  preview: { cors: { origin: "*" } },
});
