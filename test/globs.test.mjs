// Path globs: **/ stands for zero or more whole folders, so src/**/foo.ts owns src/foo.ts and
// src/a/foo.ts but never src/myfoo.ts, whose name merely ends with foo.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const build = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "atlas", "build.mjs");

function owners(tree, children) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-globs-"));
  for (const [f, text] of Object.entries(tree)) {
    fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
    fs.writeFileSync(path.join(repo, f), text);
  }
  fs.mkdirSync(path.join(repo, ".atlas"));
  fs.writeFileSync(path.join(repo, ".atlas", "model.json"), JSON.stringify({ name: "g", root: { id: "w", kind: "world", name: "g", children } }));
  const r = spawnSync(process.execPath, [build, path.join(repo, ".atlas", "model.json"), "--no-history", "--no-source", "--out", path.join(repo, "out.html")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const data = JSON.parse(fs.readFileSync(path.join(repo, "out.html"), "utf8").match(/const DATA=(.*?)<\/script>/s)[1].trim().replace(/;$/, ""));
  fs.rmSync(repo, { recursive: true, force: true });
  return Object.fromEntries(data.nodes.filter((n) => n.kind === "file").map((n) => [n.path, n.parent]));
}

test("**/ matches whole folders only, not the tail of a file name", () => {
  const o = owners({
    "src/foo.ts": "export const a = 1;",
    "src/a/foo.ts": "export const b = 1;",
    "src/a/b/foo.ts": "export const c = 1;",
    "src/myfoo.ts": "export const d = 1;",
    "src/a/myfoo.ts": "export const e = 1;",
  }, [{ id: "foos", name: "Foos", paths: ["src/**/foo.ts"] }, { id: "rest", name: "Rest", paths: ["**"] }]);
  assert.equal(o["src/foo.ts"], "foos");
  assert.equal(o["src/a/foo.ts"], "foos");
  assert.equal(o["src/a/b/foo.ts"], "foos");
  assert.equal(o["src/myfoo.ts"], "rest");
  assert.equal(o["src/a/myfoo.ts"], "rest");
});

test("a trailing **/ reads as **: src/**/ owns everything under src/", () => {
  const o = owners({
    "src/a.ts": "export const a = 1;",
    "src/x/b.ts": "export const b = 1;",
    "lib/c.ts": "export const c = 1;",
  }, [{ id: "src", name: "Src", paths: ["src/**/"] }, { id: "rest", name: "Rest", paths: ["**"] }]);
  assert.equal(o["src/a.ts"], "src");
  assert.equal(o["src/x/b.ts"], "src");
  assert.equal(o["lib/c.ts"], "rest");
});
