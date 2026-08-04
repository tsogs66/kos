import fs from "node:fs";
import path from "node:path";
import { compileContext, formatBundleMarkdown } from "../compiler/compile.js";
import type { TaskClass } from "../types.js";
import { searchIndex } from "../index/fts.js";
import { ensureDir, todayIso, writeText } from "../util/fs.js";
import { draftsDir } from "../vault/paths.js";

export interface AskResult {
  answer: string;
  bundleMarkdown: string;
  sources: string[];
  mode: "local-extractive" | "bundle-only";
}

function extractiveAnswer(
  question: string,
  chunks: Array<{ path: string; content: string }>,
): string {
  const terms = question
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 2);
  const scored: Array<{ path: string; line: string; score: number }> = [];

  for (const chunk of chunks) {
    for (const line of chunk.content.split(/\r?\n/)) {
      const lower = line.toLowerCase();
      if (line.trim().length < 20) continue;
      let score = 0;
      for (const t of terms) {
        if (lower.includes(t)) score += 1;
      }
      if (score > 0) scored.push({ path: chunk.path, line: line.trim(), score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 6);
  if (!top.length) {
    return [
      "No strong local matches in the compiled bundle.",
      "Review the bundle sources, or re-run with a narrower task class.",
      "Wire an LLM provider later via KOS execution plugins; this MVP answers extractively offline.",
    ].join("\n");
  }

  const lines = [
    `Local extractive answer for: ${question}`,
    ``,
    ...top.map((t, i) => `${i + 1}. (${t.path}) ${t.line}`),
    ``,
    `_Sources limited to privacy-approved context bundle._`,
  ];
  return lines.join("\n");
}

export function ask(
  vaultRoot: string,
  question: string,
  opts: { taskClass?: TaskClass; writeHandoffDraft?: boolean } = {},
): AskResult {
  const hits = searchIndex(vaultRoot, question, { limit: 5 });
  const bundle = compileContext({
    vaultRoot,
    task: question,
    taskClass: opts.taskClass,
    includeSearchHits: hits.map((h) => h.path),
  });

  const answer = extractiveAnswer(
    question,
    bundle.files.map((f) => ({ path: f.path, content: f.content })),
  );
  const bundleMarkdown = formatBundleMarkdown(bundle);

  if (opts.writeHandoffDraft !== false) {
    const dir = draftsDir(vaultRoot);
    ensureDir(dir);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    writeText(
      path.join(dir, `handoff-${stamp}.md`),
      [
        `---`,
        `title: Handoff draft`,
        `type: handoff-draft`,
        `ai_access: internal`,
        `review_status: draft`,
        `created: ${todayIso()}`,
        `---`,
        ``,
        `# Current Objective`,
        ``,
        question,
        ``,
        `# Current Status`,
        ``,
        `Asked via \`kos ask\`; awaiting human review before promoting to handoff.md.`,
        ``,
        `# Sources`,
        ``,
        ...bundle.files.map((f) => `- ${f.path}`),
        ``,
        `# Draft Answer`,
        ``,
        answer,
        ``,
      ].join("\n"),
    );
  }

  return {
    answer,
    bundleMarkdown,
    sources: bundle.files.map((f) => f.path),
    mode: "local-extractive",
  };
}

export function listDrafts(vaultRoot: string): string[] {
  const dir = draftsDir(vaultRoot);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(dir, f));
}

export function approveDraft(
  vaultRoot: string,
  draftPath: string,
  target: "handoff" | "memory" = "handoff",
): string {
  const abs = path.isAbsolute(draftPath)
    ? draftPath
    : path.join(draftsDir(vaultRoot), draftPath);
  if (!fs.existsSync(abs)) throw new Error(`Draft not found: ${abs}`);
  const content = fs.readFileSync(abs, "utf8");
  const destName = target === "memory" ? "memory.md" : "handoff.md";
  const dest = path.join(vaultRoot, destName);

  // Archive previous
  if (fs.existsSync(dest)) {
    const archDir = path.join(vaultRoot, "00 - System", "State", "handoff-archive");
    ensureDir(archDir);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    fs.copyFileSync(dest, path.join(archDir, `${destName}.${stamp}.md`));
  }

  // Promoted content stays draft-flagged until human edits review_status
  fs.writeFileSync(dest, content, "utf8");
  fs.unlinkSync(abs);
  return dest;
}
