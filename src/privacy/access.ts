import path from "node:path";
import matter from "gray-matter";
import type { AiAccess } from "../types.js";
import { toPosix } from "../util/fs.js";

const ACCESS_RANK: Record<AiAccess, number> = {
  public: 0,
  internal: 1,
  restricted: 2,
};

export function parseAiAccess(value: unknown): AiAccess {
  if (value === "public" || value === "internal" || value === "restricted") {
    return value;
  }
  return "restricted";
}

export function accessAllowed(
  fileAccess: AiAccess,
  maxAccess: AiAccess = "internal",
): boolean {
  return ACCESS_RANK[fileAccess] <= ACCESS_RANK[maxAccess];
}

export function extractFrontmatter(content: string): {
  data: Record<string, unknown>;
  body: string;
} {
  try {
    const parsed = matter(content);
    return { data: parsed.data as Record<string, unknown>, body: parsed.content };
  } catch {
    return { data: {}, body: content };
  }
}

/** Hard never-auto-load path prefixes (posix, relative to vault root). */
export function matchesNeverAutoLoad(
  relPath: string,
  patterns: string[],
): string | null {
  const norm = toPosix(relPath).replace(/^\.\//, "");
  for (const raw of patterns) {
    const p = toPosix(raw).replace(/^\.\//, "").replace(/\/$/, "");
    if (!p) continue;
    if (norm === p || norm.startsWith(p + "/")) return p;
    // basename / folder name contains
    if (p.includes("*")) {
      const re = new RegExp(
        "^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$",
      );
      if (re.test(norm)) return p;
    }
  }
  return null;
}

export function folderDefaultAccess(relPath: string): AiAccess | null {
  const n = toPosix(relPath).toLowerCase();
  if (n.includes("09 - attachments") || n.includes("/attachments/")) {
    return "restricted";
  }
  if (n.includes("99 - archive") || n.includes("/archive/")) {
    return "restricted";
  }
  if (n.includes("00 - system/reports") || n.includes("00 - system/state")) {
    return "restricted";
  }
  if (n.includes("personal") || n.includes("credentials") || n.includes("secrets")) {
    return "restricted";
  }
  return null;
}

export function resolveFileAccess(
  relPath: string,
  frontmatterAccess: unknown,
  defaultAccess: AiAccess,
): AiAccess {
  const fromFm = frontmatterAccess != null ? parseAiAccess(frontmatterAccess) : null;
  const fromFolder = folderDefaultAccess(relPath);
  // Missing classification is restricted (KOS contract)
  let access: AiAccess = fromFm ?? "restricted";
  if (frontmatterAccess == null && fromFolder == null) {
    access = defaultAccess === "public" ? "restricted" : "restricted";
  }
  if (fromFm == null && fromFolder) access = fromFolder;
  // Folder policy can narrow but not expand
  if (fromFolder && ACCESS_RANK[fromFolder] > ACCESS_RANK[access]) {
    access = fromFolder;
  }
  return access;
}

export function looksLikeSecret(text: string): boolean {
  const patterns = [
    /api[_-]?key\s*[:=]\s*['\"]?[a-z0-9\-_]{16,}/i,
    /secret\s*[:=]\s*['\"]?[a-z0-9\-_]{12,}/i,
    /BEGIN (RSA |OPENSSH )?PRIVATE KEY/,
    /sk-[a-zA-Z0-9]{20,}/,
    /ghp_[a-zA-Z0-9]{20,}/,
    /xox[baprs]-[a-zA-Z0-9-]{10,}/,
  ];
  return patterns.some((re) => re.test(text));
}

export function basenameSafe(p: string): string {
  return path.basename(p);
}
