# RISE Specifications (rispecs)

RISE framework specifications for the Miadi platform — creative-orientation documents that define what to build and why, before implementation. These are not implementation code.

## How to Work Here

A rispec is not a task list. It holds structural tension between current reality and desired state. When editing or creating specs, write from the creative orientation — state the desired outcome clearly, map the current reality honestly, then describe the path. Avoid extractive "gap analysis" language; name the tension instead.

## File Conventions

| Pattern | Meaning |
|---------|---------|
| `*.spec.md` | RISE specification — what to build |
| `*.kin.md` | Kin: the spec's relations across folders, layers and repositories (ancestor, upstream, downstream, sibling, guardian, place) and what each asks of the agent. `<topic>.kin.md` speaks for the folder, `NN-<part>.kin.md` for one part |
| `*.rispec.md` | Combined spec+kin in single file |
| `SPEC.md` inside a subfolder | Master spec for that domain |
| `STATUS.md` inside a subfolder | Current implementation state |
| `_archived_*.md` | Historical — do NOT edit, do NOT implement from |

## Key Decisions

- Archived files (`_archived_*`) are frozen history. If they contradict active specs, the active spec wins.
- New specs belong in a topic subfolder (create one if the topic is new). The `rispecs/` root holds only `README.md` (the roadmap: every topic folder has a row) and this file. Layout, reading order and how to move a misplaced spec: jgwill/llms-txt `llms-rispecs-layout.md` (#782)
- Moving a spec changes its folder, never its file name — code comments cite specs by name and `§`
- A spec whose relations reach another folder, layer or repository has a `.kin.md`. Two duties: keep it true when a relation changes, and read it before acting — an upstream change begins upstream (issue there, publish, then bump here), downstream is told, a held decision goes to its holder. Guidance: jgwill/llms-txt `llms-rispecs-kinship.md` (#783)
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
