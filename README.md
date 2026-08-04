# kos — Local Knowledge OS

Local-first Knowledge OS runtime for AI execution. Markdown vault stays the source of truth; a local control plane **enforces** context loading, indexes notes, and exposes CLI + MCP to Cursor / Claude / Codex.

Inspired by the IA and privacy contracts in [kravetech/kos-starter-kit](https://github.com/kravetech/kos-starter-kit). This repo adds the missing runtime.

## Why

KOS starter kits teach agents to behave via `AGENTS.md`. Agents can ignore that. **kos** compiles a privacy-approved bundle per task and hard-blocks never-auto-load paths (reports, state, attachments, archives, drafts).

## Install (local)

```bash
git clone https://github.com/tsogs66/kos.git
cd kos
npm install
npm run build
npm link   # optional: puts `kos` on your PATH
```

Requires **Node.js 20+** (22+ recommended; uses built-in `node:sqlite` FTS).

If `npm install` fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (common on corp proxies), retry:

```bash
set NODE_OPTIONS=--use-system-ca
npm install
```

## Quick start

```bash
kos init ./my-vault --name "My Knowledge OS" --user Ada
cd my-vault

kos status
kos ask "what should I do first?"
kos compile "architecture review" --class architecture
kos review
kos drafts list
```

### MCP (Cursor / Claude / Codex)

From a vault directory:

```bash
kos serve
```

Cursor MCP config example (`mcp.json`):

```json
{
  "mcpServers": {
    "kos": {
      "command": "node",
      "args": ["C:/path/to/kos/dist/cli.js", "serve"],
      "cwd": "C:/path/to/my-vault"
    }
  }
}
```

Tools: `kos_compile`, `kos_ask`, `kos_search`, `kos_privacy_scan`, `kos_reindex`, `kos_list_drafts`, `kos_approve_draft`.

## Commands

| Command | Purpose |
|--------|---------|
| `kos init [dir]` | Scaffold lean (or `--mode standard`) vault |
| `kos status` | Vault + runtime status |
| `kos index` | Rebuild local FTS index |
| `kos search <q>` | Privacy-filtered search |
| `kos compile <task>` | Enforced context bundle |
| `kos ask <q>` | Offline extractive Q&A + handoff draft |
| `kos review` | Privacy scan + pending drafts |
| `kos drafts approve <file>` | Promote draft → `handoff.md` / `memory.md` |
| `kos serve` | MCP server (stdio) |

## Architecture

```
Markdown vault  →  local FTS index  →  context compiler  →  CLI / MCP
     ↑                                                         │
     └──────── drafts approve (human gate) ←───────────────────┘
```

- **Vault**: numbered domains, `AGENTS.md`, `memory.md` / `handoff.md`, manifest.
- **Index**: `.kos/index.db` (disposable; rebuild with `kos index`).
- **Compiler**: task class → file bundle; token budget; `ai_access` filter; never-auto-load = hard skip.
- **Ask (MVP)**: local extractive answers (no cloud required). Provider plugins can plug in later.

## Privacy defaults

- Missing `ai_access` ⇒ **restricted**
- Never auto-load: System Reports/State/Installation/Linked Sources, Attachments, Archive, `.kos/drafts`
- Secrets must not live in Markdown (`kos review` scans common patterns)
- Durable memory/handoff updates go through draft approval

## Develop

```bash
npm install
npm run kos -- init ./test-output/demo --force
npm run kos -- ask "summarize active work"
npm test
```

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
