import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Package root (kos/), whether running from src/ or dist/. */
export function packageRoot(): string {
  const candidates = [
    path.resolve(__dirname, ".."),
    path.resolve(__dirname, "../.."),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "package.json"))) return c;
  }
  return path.resolve(__dirname, "..");
}

export function templatesRoot(): string {
  return path.join(packageRoot(), "templates");
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeText(filePath: string, content: string): void {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, "utf8");
}

export function readText(filePath: string): string {
  return fs.readFileSync(filePath, "utf8");
}

export function exists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

export function walkMarkdown(root: string): string[] {
  const out: string[] = [];
  const skip = new Set([".git", "node_modules", ".kos", "dist"]);

  function walk(dir: string): void {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && /\.(md|yaml|yml)$/i.test(entry.name)) {
        out.push(full);
      }
    }
  }

  walk(root);
  return out;
}

export function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}

export function relPosix(from: string, to: string): string {
  return toPosix(path.relative(from, to));
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
