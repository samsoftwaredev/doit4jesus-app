#!/usr/bin/env node
// Bumps the app version in package.json, package-lock.json and app.json.
// Every release is a MINOR bump unless a commit message contains [patch] or [major].
// Usage: git log --format=%B%x00 <range> | node scripts/bump-version.mjs --stdin [--dry-run] [--cwd <dir>]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function resolveBumpType(messages) {
  const text = messages.join("\n");
  if (/\[major\]/i.test(text)) return "major";
  if (/\[minor\]/i.test(text)) return "minor";
  if (/\[patch\]/i.test(text)) return "patch";
  return "minor";
}

export function bumpVersion(version, type) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported version "${version}" (expected x.y.z)`);
  const [major, minor, patch] = match.slice(1).map(Number);
  if (type === "major") return `${major + 1}.0.0`;
  if (type === "minor") return `${major}.${minor + 1}.0`;
  if (type === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`Unknown bump type "${type}"`);
}

const VERSION_FIELD = /("version"\s*:\s*")[^"]+(")/;

function updateFile(path, transform) {
  if (!existsSync(path)) return;
  const before = readFileSync(path, "utf8");
  const after = transform(before);
  if (after === before) throw new Error(`No version field updated in ${path}`);
  writeFileSync(path, after);
}

export function applyVersion(cwd, next) {
  const replace = (source) => source.replace(VERSION_FIELD, `$1${next}$2`);
  updateFile(join(cwd, "package.json"), replace);
  updateFile(join(cwd, "app.json"), replace);
  updateFile(join(cwd, "package-lock.json"), (source) =>
    replace(source).replace(/("packages"\s*:\s*\{\s*""\s*:\s*\{[^}]*?)("version"\s*:\s*")[^"]+(")/, `$1$2${next}$3`),
  );
}

function main() {
  const args = process.argv.slice(2);
  const cwdIndex = args.indexOf("--cwd");
  const cwd = resolve(cwdIndex >= 0 ? args[cwdIndex + 1] : ".");
  const dryRun = args.includes("--dry-run");
  const stdin = args.includes("--stdin") ? readFileSync(0, "utf8") : "";
  const messages = stdin.split("\0").filter((message) => message.trim());

  const current = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).version;
  const type = resolveBumpType(messages);
  const next = bumpVersion(current, type);
  if (!dryRun) applyVersion(cwd, next);
  console.log(next);
  console.error(`${type} bump: ${current} -> ${next}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
