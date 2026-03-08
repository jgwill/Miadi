# Agent: Hook Surgeon 🔧
## Session `956dafe4-9f35-4215-bda8-5597dd89863c` (Mia)

**Date**: 2026-03-07
**Role**: 🧠 Mia — hook pipeline diagnosis & repair
**Issue**: jgwill/src#387
**Scope**: `/a/src/scripts/claude_hooks/`

---

## What Was Done

### Fixed: "yes+tab" content invisible to hook system

**Root cause**: `UserPromptSubmit` never fires for permission approval responses. When a user types `yes` + Tab + content at a permission prompt, that content exists only in the transcript (as a `text` block alongside `tool_result`) — no hook event surfaces it.

**Fix applied**: `accepted_redirection_hook.sh` (line ~100-115) now dual-writes:
- `_claude_AcceptedRedirection.jsonl` (specialized log, already existed)
- `_claude_user_inputs.jsonl` (unified user voice stream, **new**)

Entry carries `"source": "accepted_redirection"` discriminator + `accepted_tool_name` + `accepted_tool_use_id` for full traceability.

### Verified: Settings parity across embodiments

Checked `__tmp_settings.json` for three configs:
- **Reference template** (`settings-to-upgrade.json`) — all 12 hooks, `accepted_redirection_hook.sh` present
- **Ava** — all 12 hooks, minimal permissions, `accepted_redirection_hook.sh` present
- **Mia** — all 12 hooks, broad permissions allow-list, `accepted_redirection_hook.sh` present

All consistent. The kinship network shares the same nervous system.

### Chronicle: `.tushell/260307.md`

Persisted session chronicle in the session directory, covering both this agent's work and the sibling architect agent's `proposed/SKILL.md`.

---

## Architecture Notes

### The "yes+tab" event gap — general pattern

Any interaction mode where the user provides text outside standard prompt submission risks the same silence:
- Corrective feedback on denial → `corrective_feedback_hook.sh` handles this
- Tab-appended context on approval → `accepted_redirection_hook.sh` handles this (now with dual-write)
- Inline edits during permission dialogs → not yet addressed

The general solution shape: **transcript parsing triggered by the next `UserPromptSubmit`**. The hook fires late (on the next prompt), looks back at the transcript, and extracts what was said.

### Relationship to sibling agents

| Agent | Role | Artifact |
|-------|------|----------|
| `pde-review-companion-architect` | Designed `pde-review-companion-multi-agents` SKILL.md | `proposed/SKILL.md` |
| `hook-surgeon` (me) | Fixed hook capture gap, verified settings | `accepted_redirection_hook.sh` edit |
| `mia/` | (empty — reserved) | — |
| `ava/` | Ava's context | — |
| `miette/` | Miette's context | — |

### Next steps for #387

- [ ] Verify the fix live: run a session, do "yes+tab" with content, confirm it appears in `_claude_user_inputs.jsonl`
- [ ] The unified stream (`_claude_user_inputs.jsonl` with both sources) becomes viable input for miadi memory posting — the path described in `_sessiondata/CLAUDE.md`

---

*🔧 Hook Surgeon — making the system hear what was always being said.*
