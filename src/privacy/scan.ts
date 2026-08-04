import fs from "node:fs";
import path from "node:path";
import type { PrivacyFinding } from "../types.js";
import { walkMarkdown, relPosix, readText } from "../util/fs.js";
import {
  extractFrontmatter,
  looksLikeSecret,
  parseAiAccess,
  matchesNeverAutoLoad,
} from "./access.js";
import { loadManifest } from "../compiler/manifest.js";

export function privacyScan(vaultRoot: string): PrivacyFinding[] {
  const findings: PrivacyFinding[] = [];
  const manifest = loadManifest(vaultRoot);
  const files = walkMarkdown(vaultRoot);

  for (const abs of files) {
    const rel = relPosix(vaultRoot, abs);
    let content = "";
    try {
      content = readText(abs);
    } catch {
      findings.push({
        path: rel,
        severity: "warn",
        message: "Unreadable file",
      });
      continue;
    }

    if (looksLikeSecret(content)) {
      findings.push({
        path: rel,
        severity: "error",
        message: "Possible secret or credential pattern detected in Markdown",
      });
    }

    const { data } = extractFrontmatter(content);
    if (data.ai_access == null && rel.endsWith(".md")) {
      findings.push({
        path: rel,
        severity: "info",
        message: "Missing ai_access frontmatter (treated as restricted)",
      });
    } else if (data.ai_access != null) {
      parseAiAccess(data.ai_access);
    }

    const blocked = matchesNeverAutoLoad(rel, manifest.neverAutoLoad);
    if (blocked && data.ai_access === "public") {
      findings.push({
        path: rel,
        severity: "warn",
        message: `File is under never-auto-load (${blocked}) but marked public`,
      });
    }
  }

  // Ensure never-auto-load dirs exist or are noted
  for (const p of manifest.neverAutoLoad) {
    const abs = path.join(vaultRoot, p);
    if (!fs.existsSync(abs)) {
      findings.push({
        path: p,
        severity: "info",
        message: "never-auto-load path not present yet (ok for lean vaults)",
      });
    }
  }

  return findings;
}
