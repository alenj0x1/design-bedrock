import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "bedrock-lint-"));
const file = (name: string, text: string) => {
  const path = join(dir, name);
  writeFileSync(path, text);
  return path;
};
const run = (...args: string[]) =>
  spawnSync(process.execPath, ["--conditions=source", cli, ...args], { encoding: "utf8" });

const clean = file("clean.html", '<button class="bd-button" type="button">Save</button>\n');
const broken = file("broken.html", '<p>\n  <i class="bd-buton">x</i></p>\n');
const warned = file("warned.css", ".bd-button { color: red !important }\n");
const page = file(
  "page.tsx",
  'import { Button } from "@design-bedrock/react";\nexport const A = () => <Button tone="x">a</Button>;\n',
);
const screen = file("screen.json", '{ "version": 1, "root": { "component": "button" } }');
const other = file("package.json", '{ "name": "x" }');

describe("bedrock-lint", { timeout: 30_000 }, () => {
  it("exits 0 and says so when nothing is found", () => {
    const result = run(clean);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("0 errors, 0 warnings in 1 file");
  });

  it("prints each finding with its place and rule, and exits 1 on errors", () => {
    const result = run(broken, warned);
    expect(result.status).toBe(1);
    const lines = result.stdout.trim().split("\n");
    expect(lines[0]).toBe(
      `${broken}:2:13  error  "bd-buton" is not a design-bedrock class. Did you mean "bd-button"?  (class/unknown)`,
    );
    expect(lines[1]).toMatch(/warned\.css:1:25 {2}warning {2}!important .* \(css\/important\)$/);
    expect(lines.at(-1)).toBe("1 error, 1 warning in 2 files");
  });

  it("exits 0 with warnings only", () => {
    expect(run(warned).status).toBe(0);
  });

  it("lints JSX, TSX and screen documents, and skips other JSON", () => {
    const result = run(page, screen, other, "--format", "json");
    expect(result.status).toBe(1);
    const report = JSON.parse(result.stdout);
    expect(report.errors).toBe(2);
    expect(report.files.map((f: { file: string }) => f.file)).toEqual([page, screen, other]);
    expect(report.files[0].findings[0]).toMatchObject({
      rule: "option/unknown-value",
      line: 2,
      column: 38,
    });
    expect(report.files[1].findings[0]).toMatchObject({ rule: "button/accessible-name", line: 1 });
    expect(report.files[2]).toEqual({ file: other, skipped: "not a screen document" });
  });

  it("reports a broken screen document", () => {
    const bad = file("bad.json", '{ "version": 1, "root": { "component": "buton" } }');
    const result = run(bad);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("(document/invalid)");
  });

  it("escapes control and bidi characters before printing", () => {
    const evil = file("evil.html", '<main data-bd-mode="x\u001b[31m\u202e"></main>');
    const result = run(evil);
    expect(result.stdout).toContain("\\u001b[31m\\u202e");
    expect(result.stdout.includes("\u001b")).toBe(false);
    expect(result.stdout.includes("\u202e")).toBe(false);
  });

  it("refuses files over 1 MiB, folders and missing files", () => {
    const big = file("big.css", " ".repeat(1024 * 1024 + 1));
    const folder = join(dir, "folder.css");
    mkdirSync(folder);
    const result = run(big, folder, join(dir, "missing.css"));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("bedrock-lint reads at most 1048576");
    expect(result.stderr).toContain("it is not a regular file");
    expect(result.stderr).toContain("missing.css");
  });

  it("exits 2 on usage errors", () => {
    expect(run().status).toBe(2);
    expect(run("notes.md").status).toBe(2);
    expect(run(clean, "--format", "xml").status).toBe(2);
    expect(run("--nope").status).toBe(2);
    const help = run("--help");
    expect(help.status).toBe(0);
    expect(help.stdout).toContain("Usage: bedrock-lint");
  });
});
