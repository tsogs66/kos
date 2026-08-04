import fs from "node:fs";
import path from "node:path";
import type {
  AiAccess,
  BundleFile,
  ContextBundle,
  TaskClass,
} from "../types.js";
import { classifyTask, loadManifest } from "./manifest.js";
import {
  accessAllowed,
  extractFrontmatter,
  matchesNeverAutoLoad,
  resolveFileAccess,
} from "../privacy/access.js";
import { estimateTokens } from "../util/tokens.js";
import { readText, relPosix, toPosix, walkMarkdown } from "../util/fs.js";

export interface CompileOptions {
  vaultRoot: string;
  task: string;
  taskClass?: TaskClass;
  maxAccess?: AiAccess;
  extraPaths?: string[];
  includeSearchHits?: string[];
}

function resolveBundlePaths(
  vaultRoot: string,
  entries: string[],
): string[] {
  const resolved: string[] = [];
  for (const entry of entries) {
    const abs = path.join(vaultRoot, entry);
    if (!fs.existsSync(abs)) {
      resolved.push(toPosix(entry));
      continue;
    }
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const f of walkMarkdown(abs)) {
        resolved.push(relPosix(vaultRoot, f));
      }
    } else {
      resolved.push(toPosix(entry));
    }
  }
  return [...new Set(resolved)];
}

export function compileContext(opts: CompileOptions): ContextBundle {
  const manifest = loadManifest(opts.vaultRoot);
  const taskClass = (opts.taskClass ?? classifyTask(opts.task)) as TaskClass;
  const maxAccess: AiAccess = opts.maxAccess ?? "internal";
  const bundleSpec =
    manifest.bundles[taskClass] ?? manifest.bundles.normal ?? [];

  const candidatePaths = resolveBundlePaths(opts.vaultRoot, [
    ...bundleSpec,
    ...(opts.extraPaths ?? []),
    ...(opts.includeSearchHits ?? []),
  ]);

  const files: BundleFile[] = [];
  const skipped: Array<{ path: string; reason: string }> = [];
  const neverBlocked: string[] = [];
  let tokens = 0;

  for (const rel of candidatePaths) {
    const blocked = matchesNeverAutoLoad(rel, manifest.neverAutoLoad);
    if (blocked) {
      neverBlocked.push(rel);
      skipped.push({
        path: rel,
        reason: `never-auto-load (${blocked}) — hard block`,
      });
      continue;
    }

    const abs = path.join(opts.vaultRoot, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      skipped.push({ path: rel, reason: "missing" });
      continue;
    }

    const content = readText(abs);
    const { data } = extractFrontmatter(content);
    const aiAccess = resolveFileAccess(
      rel,
      data.ai_access,
      manifest.defaultAccess,
    );

    if (!accessAllowed(aiAccess, maxAccess)) {
      skipped.push({
        path: rel,
        reason: `ai_access=${aiAccess} exceeds max=${maxAccess}`,
      });
      continue;
    }

    const estimatedTokens = estimateTokens(content);
    if (tokens + estimatedTokens > manifest.tokenBudget && files.length > 0) {
      skipped.push({
        path: rel,
        reason: `token budget ${manifest.tokenBudget} exceeded`,
      });
      continue;
    }

    files.push({ path: rel, content, aiAccess, estimatedTokens });
    tokens += estimatedTokens;
  }

  return {
    vaultRoot: opts.vaultRoot,
    task: opts.task,
    taskClass,
    files,
    skipped,
    estimatedTokens: tokens,
    tokenBudget: manifest.tokenBudget,
    compiledAt: new Date().toISOString(),
    neverAutoLoadBlocked: neverBlocked,
  };
}

export function formatBundleMarkdown(bundle: ContextBundle): string {
  const lines: string[] = [
    `# KOS Context Bundle`,
    ``,
    `- Task: ${bundle.task}`,
    `- Class: ${bundle.taskClass}`,
    `- Tokens: ${bundle.estimatedTokens} / ${bundle.tokenBudget}`,
    `- Compiled: ${bundle.compiledAt}`,
    `- Files: ${bundle.files.length}`,
    ``,
  ];

  if (bundle.neverAutoLoadBlocked.length) {
    lines.push(`## Hard-blocked (never-auto-load)`, ``);
    for (const p of bundle.neverAutoLoadBlocked) {
      lines.push(`- ${p}`);
    }
    lines.push(``);
  }

  for (const f of bundle.files) {
    lines.push(`## ${f.path}`, ``);
    lines.push(`<!-- ai_access: ${f.aiAccess} | ~${f.estimatedTokens} tokens -->`, ``);
    lines.push(f.content.trimEnd(), ``, `---`, ``);
  }

  if (bundle.skipped.length) {
    lines.push(`## Skipped`, ``);
    for (const s of bundle.skipped) {
      lines.push(`- ${s.path}: ${s.reason}`);
    }
    lines.push(``);
  }

  return lines.join("\n");
}
