import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { initVault } from "../src/vault/init.js";
import { compileContext } from "../src/compiler/compile.js";
import { rebuildIndex, searchIndex } from "../src/index/fts.js";

function tempVault(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "kos-test-"));
}

test("init + compile blocks never-auto-load", () => {
  const dir = tempVault();
  initVault({
    targetDir: dir,
    systemName: "Test KOS",
    shortName: "TKOS",
    preferredName: "Tester",
    mode: "lean",
    force: true,
  });

  const bundle = compileContext({
    vaultRoot: dir,
    task: "normal status check",
    taskClass: "normal",
    extraPaths: ["00 - System/Reports/README.md", "09 - Attachments/README.md"],
  });

  assert.ok(bundle.files.some((f) => f.path === "AGENTS.md"));
  assert.ok(bundle.files.some((f) => f.path === "handoff.md"));
  assert.ok(
    bundle.skipped.some((s) => s.path.includes("Reports") && /never-auto-load/.test(s.reason)),
  );
  assert.ok(
    bundle.skipped.some((s) => s.path.includes("Attachments")),
  );
  assert.equal(
    bundle.files.some((f) => f.path.includes("Reports")),
    false,
  );
});

test("index search finds project context", () => {
  const dir = tempVault();
  initVault({
    targetDir: dir,
    systemName: "Test KOS",
    shortName: "TKOS",
    preferredName: "Tester",
    mode: "lean",
    force: true,
  });
  const { count } = rebuildIndex(dir);
  assert.ok(count > 5);
  const hits = searchIndex(dir, "Example Project", { limit: 5 });
  assert.ok(hits.length >= 1);
  assert.ok(hits.some((h) => h.path.includes("PROJECT-CONTEXT")));
});
