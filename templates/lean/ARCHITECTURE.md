---
title: "{{system_name}} Architecture"
type: authority
status: active
owner: "{{preferred_name}}"
created: {{installation_date}}
updated: {{installation_date}}
ai_access: internal
ai_generated: true
review_status: draft
---

# Architecture

{{system_name}} is a Markdown-first Knowledge OS with a local control plane.

## Layers

1. Vault — numbered domains, AGENTS.md, memory/handoff.
2. Index — local FTS in `.kos/index.db` (rebuildable).
3. Compiler — task → approved bundle; never-auto-load is hard-blocked.
4. Execution — CLI + MCP; optional provider plugins later.

## Non-goals

- Cloud sync by default.
- Auto-promoting AI text into durable memory without approval.
