#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { initVault } from "./vault/init.js";
import { findVaultRoot, requireVaultRoot } from "./vault/paths.js";
import { compileContext, formatBundleMarkdown } from "./compiler/compile.js";
import { rebuildIndex, searchIndex } from "./index/fts.js";
import { ask, approveDraft, listDrafts } from "./ask/ask.js";
import { privacyScan } from "./privacy/scan.js";
import { startMcpServer } from "./mcp/server.js";
import type { TaskClass } from "./types.js";
import { exists, readText } from "./util/fs.js";

const program = new Command();

program
  .name("kos")
  .description(
    "Local Knowledge OS — enforced context compiler, FTS index, CLI, MCP",
  )
  .version("0.1.0");

program
  .command("init")
  .description("Create a lean KOS-compatible Markdown vault")
  .argument("[dir]", "Target directory", ".")
  .option("-n, --name <name>", "System name", "My Knowledge OS")
  .option("-s, --short <short>", "Short name", "KOS")
  .option("-u, --user <name>", "Preferred name", "Operator")
  .option("-m, --mode <mode>", "lean | standard", "lean")
  .option("-f, --force", "Overwrite scaffold into non-empty dir", false)
  .action((dir: string, opts) => {
    const mode = opts.mode === "standard" ? "standard" : "lean";
    const { vaultRoot } = initVault({
      targetDir: dir,
      systemName: opts.name,
      shortName: opts.short,
      preferredName: opts.user,
      mode,
      force: Boolean(opts.force),
    });
    const { count } = rebuildIndex(vaultRoot);
    console.log(`Initialized vault at ${vaultRoot}`);
    console.log(`Mode: ${mode}`);
    console.log(`Indexed ${count} files`);
    console.log(`Next: cd "${vaultRoot}" && kos ask "what should I do first?"`);
  });

program
  .command("status")
  .description("Show vault and runtime status")
  .action(() => {
    const root = findVaultRoot();
    if (!root) {
      console.log("No vault in this directory tree.");
      process.exitCode = 1;
      return;
    }
    console.log(`Vault: ${root}`);
    const cfg = path.join(root, ".kos", "config.json");
    if (exists(cfg)) {
      console.log(readText(cfg).trim());
    }
    console.log(`AGENTS.md: ${exists(path.join(root, "AGENTS.md")) ? "yes" : "no"}`);
    console.log(
      `Index: ${exists(path.join(root, ".kos", "index.db")) ? "yes" : "missing (run kos index)"}`,
    );
  });

program
  .command("index")
  .description("Rebuild local FTS index")
  .action(() => {
    const root = requireVaultRoot();
    const { count } = rebuildIndex(root);
    console.log(`Indexed ${count} markdown files into .kos/index.db`);
  });

program
  .command("search")
  .description("Search the local index")
  .argument("<query>")
  .option("-n, --limit <n>", "Max hits", "8")
  .action((query: string, opts) => {
    const root = requireVaultRoot();
    const hits = searchIndex(root, query, { limit: Number(opts.limit) || 8 });
    if (!hits.length) {
      console.log("No hits.");
      return;
    }
    for (const h of hits) {
      console.log(`[${h.aiAccess}] ${h.path}`);
      console.log(`  ${h.snippet}`);
    }
  });

program
  .command("compile")
  .description("Compile an enforced context bundle")
  .argument("<task>")
  .option(
    "-c, --class <class>",
    "quick|normal|project|architecture|design|product|business|custom",
  )
  .option("--json", "Emit JSON", false)
  .action((task: string, opts) => {
    const root = requireVaultRoot();
    const bundle = compileContext({
      vaultRoot: root,
      task,
      taskClass: opts.class as TaskClass | undefined,
    });
    if (opts.json) {
      console.log(
        JSON.stringify(
          {
            ...bundle,
            files: bundle.files.map(({ path: p, aiAccess, estimatedTokens }) => ({
              path: p,
              aiAccess,
              estimatedTokens,
            })),
          },
          null,
          2,
        ),
      );
    } else {
      console.log(formatBundleMarkdown(bundle));
    }
  });

program
  .command("ask")
  .description("Ask against a compiled privacy-safe bundle (offline extractive)")
  .argument("<question>")
  .option("-c, --class <class>", "Task class override")
  .option("--show-bundle", "Also print the compiled bundle", false)
  .action((question: string, opts) => {
    const root = requireVaultRoot();
    const result = ask(root, question, {
      taskClass: opts.class as TaskClass | undefined,
    });
    console.log(result.answer);
    console.log("\nSources:");
    for (const s of result.sources) console.log(`- ${s}`);
    if (opts.showBundle) {
      console.log("\n---\n");
      console.log(result.bundleMarkdown);
    }
  });

program
  .command("review")
  .description("Privacy scan and draft review")
  .option("--privacy", "Run privacy scan", true)
  .action((opts) => {
    const root = requireVaultRoot();
    if (opts.privacy) {
      const findings = privacyScan(root);
      const errors = findings.filter((f) => f.severity === "error");
      const warns = findings.filter((f) => f.severity === "warn");
      console.log(
        `Privacy scan: ${findings.length} findings (${errors.length} error, ${warns.length} warn)`,
      );
      for (const f of findings.filter((x) => x.severity !== "info")) {
        console.log(`[${f.severity}] ${f.path}: ${f.message}`);
      }
      if (errors.length) process.exitCode = 2;
    }
    const drafts = listDrafts(root);
    console.log(`\nPending drafts: ${drafts.length}`);
    for (const d of drafts) console.log(`- ${d}`);
  });

program
  .command("drafts")
  .description("List or approve drafts")
  .argument("[action]", "list | approve", "list")
  .argument("[draft]", "Draft filename or path")
  .option("-t, --target <target>", "handoff | memory", "handoff")
  .action((action: string, draft: string | undefined, opts) => {
    const root = requireVaultRoot();
    if (action === "list" || !action) {
      const drafts = listDrafts(root);
      if (!drafts.length) console.log("(no drafts)");
      else drafts.forEach((d) => console.log(d));
      return;
    }
    if (action === "approve") {
      if (!draft) throw new Error("Usage: kos drafts approve <draft> [--target handoff|memory]");
      const dest = approveDraft(
        root,
        draft,
        opts.target === "memory" ? "memory" : "handoff",
      );
      console.log(`Approved -> ${dest}`);
      return;
    }
    throw new Error(`Unknown action: ${action}`);
  });

program
  .command("serve")
  .description("Start MCP server on stdio (for Cursor / Claude / Codex)")
  .action(async () => {
    await startMcpServer();
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
