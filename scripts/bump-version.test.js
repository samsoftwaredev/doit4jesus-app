const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const { afterEach, describe, expect, it } = require("@jest/globals");

const script = resolve(process.cwd(), "scripts/bump-version.mjs");
const directories = [];

function run(messages, extraArgs = []) {
  const cwd = mkdtempSync(join(tmpdir(), "doit4jesus-bump-"));
  directories.push(cwd);
  writeFileSync(join(cwd, "package.json"), '{\n  "name": "x",\n  "version": "1.4.2"\n}\n');
  writeFileSync(join(cwd, "app.json"), '{\n  "expo": {\n    "version": "1.4.2"\n  }\n}\n');
  writeFileSync(
    join(cwd, "package-lock.json"),
    '{\n  "name": "x",\n  "version": "1.4.2",\n  "packages": {\n    "": {\n      "name": "x",\n      "version": "1.4.2"\n    },\n    "node_modules/y": {\n      "version": "9.9.9"\n    }\n  }\n}\n',
  );
  const result = spawnSync("node", [script, "--stdin", "--cwd", cwd, ...extraArgs], {
    input: messages.join("\0"),
    encoding: "utf8",
  });
  return { cwd, result };
}

afterEach(() => {
  while (directories.length) rmSync(directories.pop(), { recursive: true, force: true });
});

describe("bump-version", () => {
  it.each([
    [["add events"], "1.5.0"],
    [[], "1.5.0"],
    [["fix typo [patch]"], "1.4.3"],
    [["big change [major]"], "2.0.0"],
    [["a [patch]", "b [major]"], "2.0.0"],
    [["a [patch]", "b [minor]"], "1.5.0"],
  ])("resolves %j to %s", (messages, expected) => {
    const { result } = run(messages, ["--dry-run"]);
    expect(result.stdout.trim()).toBe(expected);
  });

  it("updates package.json, app.json and the lockfile root only", () => {
    const { cwd } = run(["add events"]);
    expect(readFileSync(join(cwd, "package.json"), "utf8")).toContain('"version": "1.5.0"');
    expect(readFileSync(join(cwd, "app.json"), "utf8")).toContain('"version": "1.5.0"');
    const lock = JSON.parse(readFileSync(join(cwd, "package-lock.json"), "utf8"));
    expect(lock.version).toBe("1.5.0");
    expect(lock.packages[""].version).toBe("1.5.0");
    expect(lock.packages["node_modules/y"].version).toBe("9.9.9");
  });
});
