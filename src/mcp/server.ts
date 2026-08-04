import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { compileContext, formatBundleMarkdown } from "../compiler/compile.js";
import { ask, approveDraft, listDrafts } from "../ask/ask.js";
import { searchIndex, rebuildIndex } from "../index/fts.js";
import { privacyScan } from "../privacy/scan.js";
import { requireVaultRoot } from "../vault/paths.js";
import type { TaskClass } from "../types.js";

export async function startMcpServer(vaultRoot?: string): Promise<void> {
  const root = requireVaultRoot(vaultRoot ?? process.cwd());

  const server = new McpServer({
    name: "kos",
    version: "0.1.0",
  });

  server.tool(
    "kos_compile",
    "Compile a privacy-enforced context bundle for a task. Never-auto-load paths are hard-blocked.",
    {
      task: z.string().describe("Task description or question"),
      taskClass: z
        .enum([
          "quick",
          "normal",
          "project",
          "architecture",
          "design",
          "product",
          "business",
          "custom",
        ])
        .optional(),
    },
    async ({ task, taskClass }) => {
      const bundle = compileContext({
        vaultRoot: root,
        task,
        taskClass: taskClass as TaskClass | undefined,
      });
      return {
        content: [
          {
            type: "text" as const,
            text: formatBundleMarkdown(bundle),
          },
        ],
      };
    },
  );

  server.tool(
    "kos_search",
    "Full-text search the local vault index (privacy filtered).",
    {
      query: z.string(),
      limit: z.number().int().min(1).max(20).optional(),
    },
    async ({ query, limit }) => {
      const hits = searchIndex(root, query, { limit });
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(hits, null, 2),
          },
        ],
      };
    },
  );

  server.tool(
    "kos_ask",
    "Ask against an enforced context bundle (local extractive MVP).",
    {
      question: z.string(),
      taskClass: z
        .enum([
          "quick",
          "normal",
          "project",
          "architecture",
          "design",
          "product",
          "business",
          "custom",
        ])
        .optional(),
    },
    async ({ question, taskClass }) => {
      const result = ask(root, question, {
        taskClass: taskClass as TaskClass | undefined,
      });
      return {
        content: [
          {
            type: "text" as const,
            text: [
              result.answer,
              "",
              "## Sources",
              ...result.sources.map((s) => `- ${s}`),
            ].join("\n"),
          },
        ],
      };
    },
  );

  server.tool(
    "kos_privacy_scan",
    "Scan the vault for privacy issues (secrets, missing ai_access).",
    {},
    async () => {
      const findings = privacyScan(root);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(findings, null, 2),
          },
        ],
      };
    },
  );

  server.tool(
    "kos_reindex",
    "Rebuild the local FTS index from Markdown (skips never-auto-load).",
    {},
    async () => {
      const { count } = rebuildIndex(root);
      return {
        content: [
          {
            type: "text" as const,
            text: `Indexed ${count} markdown files.`,
          },
        ],
      };
    },
  );

  server.tool(
    "kos_list_drafts",
    "List pending handoff/memory drafts awaiting human approval.",
    {},
    async () => {
      const drafts = listDrafts(root);
      return {
        content: [{ type: "text" as const, text: drafts.join("\n") || "(none)" }],
      };
    },
  );

  server.tool(
    "kos_approve_draft",
    "Approve a draft into handoff.md or memory.md (archives previous).",
    {
      draftPath: z.string(),
      target: z.enum(["handoff", "memory"]).optional(),
    },
    async ({ draftPath, target }) => {
      const dest = approveDraft(root, draftPath, target ?? "handoff");
      return {
        content: [{ type: "text" as const, text: `Approved -> ${dest}` }],
      };
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
