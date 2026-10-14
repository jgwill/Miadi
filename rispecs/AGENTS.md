# RISE Specifications (rispecs)

RISE framework specifications for the Miadi platform — creative-orientation documents that define what to build and why, before implementation. These are not implementation code.

## How to Work Here

A rispec is not a task list. It holds structural tension between current reality and desired state. When editing or creating specs, write from the creative orientation — state the desired outcome clearly, map the current reality honestly, then describe the path. Avoid extractive "gap analysis" language; name the tension instead.

## File Conventions

| Pattern | Meaning |
|---------|---------|
| `*.spec.md` | RISE specification — what to build |
| `*.kin.md` | The kin file: who and what the spec is in relationship with (came from, we rely on, relies on us, walks beside, holds a decision), where each relative lives, and what each relationship asks of us. Every topic folder has one: `<topic>.kin.md` |
| `*.rispec.md` | Combined spec+kin in single file |
| `SPEC.md` inside a subfolder | Master spec for that domain |
| `STATUS.md` inside a subfolder | Current implementation state |
| `_archived_*.md` | Historical — do NOT edit, do NOT implement from |

## Key Decisions

- Archived files (`_archived_*`) are frozen history. If they contradict active specs, the active spec wins.
- New specs belong in a topic subfolder (create one if the topic is new). The `rispecs/` root holds only `README.md` (the roadmap: every topic folder has a row) and this file. Layout, reading order and how to move a misplaced spec: jgwill/llms-txt `llms-rispecs-layout.md` (#782)
- Moving a spec changes its folder, never its file name — code comments cite specs by name and `§`
- Every topic folder has a kin file. Write it when you write the folder's first spec, or before you change a spec in a folder that has none. Keep it true, and read it before acting: what we rely on, we change there first (issue there, publish, then bump here); what relies on us, we tell; a held decision goes to its keeper. *Relationship* here means relationality, not a database relation. Guidance: jgwill/llms-txt `llms-relationality.md`, `llms-rispecs-kinship.md` (#783)
- A2A specs under `a2a/` are historical/reference only — do not treat as working substrate

## Active Domain Folders

| Folder | Domain |
|--------|--------|
| `miadi-code/miadi-agent/` | Miadi-Agent runtime specs + contracts |
| `hermes-agent-runtime/` | Hermes runtime boundary sketch |
| `hermes-navigator/` | symlink to `tide-runtime/` |
| `tide-runtime/` | the `ironsilk` runtime (`tide` CLI), its TypeScript client and the `/tide` cockpit |
| `pde/` | Prompt Decomposition (PDE) specs |
| `editor-operator-surface/` | ACP-backed operator editor |
| `mcp-server/` | MCP server specs |

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Implementing from `_archived_*` | Find the active spec folder instead |
| Writing implementation steps as a spec | Write desired state + structural tension, not a task list |
| Adding prose without RISE structure | Use Intent → Desired State → Current Reality → Path |
