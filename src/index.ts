export { compileContext, formatBundleMarkdown } from "./compiler/compile.js";
export { loadManifest, classifyTask } from "./compiler/manifest.js";
export { initVault } from "./vault/init.js";
export { findVaultRoot, requireVaultRoot } from "./vault/paths.js";
export { rebuildIndex, searchIndex } from "./index/fts.js";
export { ask, approveDraft, listDrafts } from "./ask/ask.js";
export { privacyScan } from "./privacy/scan.js";
export { startMcpServer } from "./mcp/server.js";
