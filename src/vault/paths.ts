import path from "node:path";
import { exists } from "../util/fs.js";

export const KOS_MARKER = ".kos";
export const MANIFEST_REL =
  "00 - System/Config/ai-context-manifest.yaml";

export function findVaultRoot(start: string = process.cwd()): string | null {
  let cur = path.resolve(start);
  for (;;) {
    if (
      exists(path.join(cur, "AGENTS.md")) &&
      exists(path.join(cur, MANIFEST_REL))
    ) {
      return cur;
    }
    if (exists(path.join(cur, KOS_MARKER, "config.json"))) {
      return cur;
    }
    const parent = path.dirname(cur);
    if (parent === cur) return null;
    cur = parent;
  }
}

export function requireVaultRoot(start?: string): string {
  const root = findVaultRoot(start);
  if (!root) {
    throw new Error(
      "No KOS vault found. Run `kos init` or cd into a vault with AGENTS.md and ai-context-manifest.yaml.",
    );
  }
  return root;
}

export function kosDir(vaultRoot: string): string {
  return path.join(vaultRoot, KOS_MARKER);
}

export function indexDbPath(vaultRoot: string): string {
  return path.join(kosDir(vaultRoot), "index.db");
}

export function draftsDir(vaultRoot: string): string {
  return path.join(kosDir(vaultRoot), "drafts");
}
