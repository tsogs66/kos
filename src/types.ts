export type AiAccess = "public" | "internal" | "restricted";

export type TaskClass =
  | "quick"
  | "normal"
  | "project"
  | "architecture"
  | "design"
  | "product"
  | "business"
  | "custom";

export interface VaultFileMeta {
  path: string;
  title?: string;
  type?: string;
  aiAccess: AiAccess;
  reviewStatus?: string;
  canonical?: boolean;
  exists: boolean;
}

export interface BundleFile {
  path: string;
  content: string;
  aiAccess: AiAccess;
  estimatedTokens: number;
}

export interface ContextBundle {
  vaultRoot: string;
  task: string;
  taskClass: TaskClass;
  files: BundleFile[];
  skipped: Array<{ path: string; reason: string }>;
  estimatedTokens: number;
  tokenBudget: number;
  compiledAt: string;
  neverAutoLoadBlocked: string[];
}

export interface ContextManifest {
  version: number;
  tokenBudget: number;
  neverAutoLoad: string[];
  defaultAccess: AiAccess;
  bundles: Record<string, string[]>;
  allowedAccess: AiAccess[];
}

export interface SearchHit {
  path: string;
  title: string;
  snippet: string;
  score: number;
  aiAccess: AiAccess;
}

export interface PrivacyFinding {
  path: string;
  severity: "info" | "warn" | "error";
  message: string;
}

export interface InitOptions {
  targetDir: string;
  systemName: string;
  shortName: string;
  preferredName: string;
  mode: "lean" | "standard";
  force?: boolean;
}
