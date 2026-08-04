import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import type { AiAccess, ContextManifest } from "../types.js";
import { MANIFEST_REL } from "../vault/paths.js";
import { readText } from "../util/fs.js";

const DEFAULT_NEVER = [
  "00 - System/Reports",
  "00 - System/State",
  "00 - System/Linked Sources",
  "00 - System/Installation",
  "09 - Attachments",
  "99 - Archive",
  ".kos/drafts",
];

const DEFAULT_BUNDLES: Record<string, string[]> = {
  quick: ["AGENTS.md", "me.md"],
  normal: ["AGENTS.md", "me.md", "memory.md", "handoff.md", "CONTEXT-POLICY.md"],
  project: [
    "AGENTS.md",
    "me.md",
    "memory.md",
    "handoff.md",
    "CONTEXT-POLICY.md",
    "02 - Projects/Active",
  ],
  architecture: [
    "AGENTS.md",
    "me.md",
    "CONTEXT-POLICY.md",
    "ARCHITECTURE.md",
    "handoff.md",
  ],
  design: ["AGENTS.md", "me.md", "CONTEXT-POLICY.md", "DESIGN.md", "handoff.md"],
  product: [
    "AGENTS.md",
    "me.md",
    "CONTEXT-POLICY.md",
    "PRODUCT.md",
    "handoff.md",
  ],
  business: [
    "AGENTS.md",
    "me.md",
    "CONTEXT-POLICY.md",
    "01 - Business/Business-MOC.md",
    "handoff.md",
  ],
  custom: ["AGENTS.md", "me.md", "CONTEXT-POLICY.md"],
};

export function defaultManifest(): ContextManifest {
  return {
    version: 1,
    tokenBudget: 8000,
    neverAutoLoad: [...DEFAULT_NEVER],
    defaultAccess: "internal",
    bundles: { ...DEFAULT_BUNDLES },
    allowedAccess: ["public", "internal"],
  };
}

export function loadManifest(vaultRoot: string): ContextManifest {
  const abs = path.join(vaultRoot, MANIFEST_REL);
  const base = defaultManifest();
  if (!fs.existsSync(abs)) return base;

  const raw = YAML.parse(readText(abs)) as Record<string, unknown>;
  const never =
    (raw.never_auto_load as string[]) ??
    (raw.neverAutoLoad as string[]) ??
    base.neverAutoLoad;
  const bundles =
    (raw.bundles as Record<string, string[]>) ?? base.bundles;
  const tokenBudget =
    Number(raw.token_budget ?? raw.tokenBudget ?? base.tokenBudget) ||
    base.tokenBudget;
  const defaultAccess = (raw.default_access ??
    raw.defaultAccess ??
    base.defaultAccess) as AiAccess;
  const allowedAccess = (raw.allowed_access ??
    raw.allowedAccess ??
    base.allowedAccess) as AiAccess[];

  return {
    version: Number(raw.version ?? 1),
    tokenBudget,
    neverAutoLoad: never,
    defaultAccess,
    bundles: { ...DEFAULT_BUNDLES, ...bundles },
    allowedAccess,
  };
}

export function classifyTask(task: string): keyof typeof DEFAULT_BUNDLES {
  const t = task.toLowerCase();
  if (/\b(arch(itecture)?|system design)\b/.test(t)) return "architecture";
  if (/\bdesign\b/.test(t)) return "design";
  if (/\bproduct\b/.test(t)) return "product";
  if (/\bbusiness|revenue|finance\b/.test(t)) return "business";
  if (/\bproject|active work|sprint\b/.test(t)) return "project";
  if (/\bquick|one.?liner|tl;?dr\b/.test(t)) return "quick";
  if (task.trim().split(/\s+/).length <= 4) return "quick";
  return "normal";
}
