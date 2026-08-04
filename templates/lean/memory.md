---
title: "{{system_name}} Memory"
type: memory
status: active
owner: "{{preferred_name}}"
created: {{installation_date}}
updated: {{installation_date}}
ai_access: internal
ai_generated: true
review_status: draft
canonical: true
---

# Durable Memory

Approved, long-lived facts about how this Knowledge OS is used.

## Standing Decisions

- Privacy-first defaults: missing `ai_access` is restricted.
- Markdown vault is the source of truth; `.kos/index.db` is disposable.

## Preferences

- Use `kos ask` / MCP tools for context instead of dumping whole domains.

## Do Not Forget

- Never store secrets in Markdown.
