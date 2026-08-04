---
title: "{{system_name}} Handoff"
type: handoff
status: active
owner: "{{preferred_name}}"
created: {{installation_date}}
updated: {{installation_date}}
ai_access: internal
ai_generated: true
review_status: draft
canonical: true
---

# Current Objective

Review and activate the newly installed {{system_name}}.

# Current Status

Installation generated; human review required.

# Decisions Made

- Standard privacy-first defaults applied.
- Local `kos` runtime available for compile / ask / MCP.

# Files Changed

- Initial lean vault scaffold generated.

# Open Issues

- Confirm profile, privacy, and automation choices.

# Next Action

Run `kos ask "what should I do first?"` and review `.kos/drafts/`.

# Risks

- Generated context remains draft until reviewed.

Keep this file below 2,000 tokens. Replace and refresh it; archive meaningful prior states separately.
