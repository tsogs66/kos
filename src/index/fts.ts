import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import type { AiAccess, SearchHit } from "../types.js";
import {
  extractFrontmatter,
  matchesNeverAutoLoad,
  resolveFileAccess,
} from "../privacy/access.js";
import { loadManifest } from "../compiler/manifest.js";
import { ensureDir, readText, relPosix, walkMarkdown } from "../util/fs.js";
import { indexDbPath, kosDir } from "../vault/paths.js";

export function openIndex(vaultRoot: string): DatabaseSync {
  ensureDir(kosDir(vaultRoot));
  const db = new DatabaseSync(indexDbPath(vaultRoot));
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(
      path,
      title,
      body,
      ai_access UNINDEXED
    );
  `);
  return db;
}

export function rebuildIndex(vaultRoot: string): { count: number } {
  const dbPath = indexDbPath(vaultRoot);
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

  const db = openIndex(vaultRoot);
  const manifest = loadManifest(vaultRoot);
  const files = walkMarkdown(vaultRoot);
  let count = 0;

  const insert = db.prepare(
    `INSERT INTO docs_fts (path, title, body, ai_access) VALUES (?, ?, ?, ?)`,
  );

  db.exec("BEGIN");
  try {
    for (const abs of files) {
      const rel = relPosix(vaultRoot, abs);
      if (matchesNeverAutoLoad(rel, manifest.neverAutoLoad)) continue;
      if (!rel.endsWith(".md")) continue;

      const content = readText(abs);
      const { data, body } = extractFrontmatter(content);
      const aiAccess = resolveFileAccess(
        rel,
        data.ai_access,
        manifest.defaultAccess,
      );
      const title = String(data.title ?? rel);
      insert.run(rel, title, body, aiAccess);
      count++;
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    db.close();
  }

  return { count };
}

export function searchIndex(
  vaultRoot: string,
  query: string,
  opts: { limit?: number; maxAccess?: AiAccess } = {},
): SearchHit[] {
  const limit = opts.limit ?? 8;
  const maxAccess = opts.maxAccess ?? "internal";
  if (!fs.existsSync(indexDbPath(vaultRoot))) {
    rebuildIndex(vaultRoot);
  }

  const db = openIndex(vaultRoot);
  try {
    const terms = query
      .replace(/[^\w\s-]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1);
    if (!terms.length) return [];

    const matchQuery = terms.map((t) => `"${t}"`).join(" OR ");

    const rows = db
      .prepare(
        `
      SELECT path, title, ai_access,
             snippet(docs_fts, 2, '', '', '…', 24) AS snip,
             bm25(docs_fts) AS score
      FROM docs_fts
      WHERE docs_fts MATCH ?
      ORDER BY score
      LIMIT ?
    `,
      )
      .all(matchQuery, limit) as Array<{
      path: string;
      title: string;
      ai_access: string;
      snip: string;
      score: number;
    }>;

    const rank: Record<string, number> = {
      public: 0,
      internal: 1,
      restricted: 2,
    };
    const maxRank = rank[maxAccess] ?? 1;

    return rows
      .filter((r) => (rank[r.ai_access] ?? 2) <= maxRank)
      .map((r) => ({
        path: r.path,
        title: r.title,
        snippet: r.snip,
        score: r.score,
        aiAccess: r.ai_access as AiAccess,
      }));
  } finally {
    db.close();
  }
}
