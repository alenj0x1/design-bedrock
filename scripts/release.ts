// Turns the Unreleased section of both CHANGELOGs into a version, sets that version in every
// package.json, commits and creates an annotated tag. It never pushes.
//
//   node scripts/release.ts 0.2.0 [--dry-run]
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const REPO = "https://github.com/alenj0x1/design-bedrock";
const SEMVER = /^\d+\.\d+\.\d+$/;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { "dry-run": { type: "boolean" } },
});
const version = positionals[0];
if (!version || !SEMVER.test(version) || positionals.length > 1) {
  fail("Usage: node scripts/release.ts <major.minor.patch> [--dry-run]");
}
const dryRun = values["dry-run"] ?? false;
const root = join(import.meta.dirname, "..");

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

if (git("status", "--porcelain")) fail("The working tree has changes: commit or stash them first.");
if (git("tag", "--list", `v${version}`)) fail(`The tag v${version} already exists.`);

const date = new Date().toISOString().slice(0, 10);
const tags = git("tag", "--list", "v*", "--sort=-v:refname").split("\n").filter(Boolean);
const previous = tags[0];
const link = previous
  ? `${REPO}/compare/${previous}...v${version}`
  : `${REPO}/releases/tag/v${version}`;

const changelogs = [
  { file: "CHANGELOG.md", heading: "Unreleased" },
  { file: "CHANGELOG.es.md", heading: "Sin publicar" },
];
const notes: string[] = [];
const writes = new Map<string, string>();

for (const { file, heading } of changelogs) {
  const text = readFileSync(join(root, file), "utf8");
  const start = text.indexOf(`## [${heading}]`);
  if (start === -1) fail(`${file} has no "## [${heading}]" section: nothing to release.`);
  const body = text.slice(start + `## [${heading}]`.length);
  const end = body.search(/^## \[/m);
  const section = (end === -1 ? body : body.slice(0, end)).replace(/^\[[^\]]+\]: .*$/gm, "").trim();
  if (!section) fail(`The "${heading}" section of ${file} is empty.`);
  notes.push(section);

  let next = text.replace(`## [${heading}]`, `## [${version}] - ${date}`);
  const reference = new RegExp(`^\\[${heading}\\]: .*$`, "m");
  next = reference.test(next)
    ? next.replace(reference, `[${version}]: ${link}`)
    : `${next.trimEnd()}\n\n[${version}]: ${link}\n`;
  writes.set(file, next);
}

const manifests = [
  "package.json",
  ...readdirSync(join(root, "packages")).map((dir) => join("packages", dir, "package.json")),
];
for (const file of manifests) {
  const text = readFileSync(join(root, file), "utf8");
  const json = JSON.parse(text) as { version?: string; private?: boolean };
  if (json.private && json.version === undefined) continue;
  writes.set(file, text.replace(/"version": "[^"]*"/, `"version": "${version}"`));
}

const message = `${notes[0]}\n\n---\n\n${notes[1]}`;
if (dryRun) {
  console.log(`Would release v${version} on ${date}${previous ? ` after ${previous}` : ""}.`);
  console.log(`Files: ${[...writes.keys()].join(", ")}\n\n${message}`);
  process.exit(0);
}

for (const [file, text] of writes) writeFileSync(join(root, file), text);
git("add", ...writes.keys());
git("commit", "-m", `chore(release): ${version}`);
git("tag", "-a", `v${version}`, "-m", `v${version}\n\n${message}`);
console.log(`Released v${version}: commit and tag created. Push with git push --follow-tags.`);

function fail(text: string): never {
  console.error(text);
  process.exit(1);
}
