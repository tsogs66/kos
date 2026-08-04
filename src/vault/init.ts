import fs from "node:fs";
import path from "node:path";
import type { InitOptions } from "../types.js";
import { ensureDir, templatesRoot, todayIso, writeText } from "../util/fs.js";
import { kosDir } from "./paths.js";

function applyVars(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
}

function copyTemplateTree(
  srcDir: string,
  destDir: string,
  vars: Record<string, string>,
): void {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Template missing: ${srcDir}`);
  }
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const from = path.join(srcDir, entry.name);
    const to = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      ensureDir(to);
      copyTemplateTree(from, to, vars);
    } else {
      const raw = fs.readFileSync(from, "utf8");
      writeText(to, applyVars(raw, vars));
    }
  }
}

export function initVault(opts: InitOptions): { vaultRoot: string } {
  const target = path.resolve(opts.targetDir);
  if (fs.existsSync(target) && fs.readdirSync(target).length > 0 && !opts.force) {
    throw new Error(
      `Target not empty: ${target}. Use --force to overwrite scaffold files.`,
    );
  }

  ensureDir(target);
  const mode = opts.mode === "standard" ? "standard" : "lean";
  const leanTpl = path.join(templatesRoot(), "lean");
  const modeTpl = path.join(templatesRoot(), mode);
  const vars = {
    system_name: opts.systemName,
    system_short_name: opts.shortName,
    preferred_name: opts.preferredName,
    installation_date: todayIso(),
  };

  // Always start from lean; standard overlays extra domains.
  copyTemplateTree(leanTpl, target, vars);
  if (mode === "standard" && fs.existsSync(modeTpl)) {
    copyTemplateTree(modeTpl, target, vars);
  }

  const runtime = kosDir(target);
  ensureDir(runtime);
  ensureDir(path.join(runtime, "drafts"));
  writeText(
    path.join(runtime, "config.json"),
    JSON.stringify(
      {
        version: 1,
        systemName: opts.systemName,
        shortName: opts.shortName,
        preferredName: opts.preferredName,
        mode,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ) + "\n",
  );

  return { vaultRoot: target };
}
