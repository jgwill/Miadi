# Priority 2 — Subagent Discipline + Between-Loop Steer Patch Plan

**Scout**: Copilot CLI  
**Session PDE**: `2604200848--3fe8b9b3-50d1-4d06-8e04-f2f51676820b`  
**Date**: 2026-04-20  
**Status**: ⏳ Implementation-ready memo — awaiting NORTH executor

---

## 1. Gap Inventory: What Is Missing Today

### 1a. Subagent-only discipline

`copilot-miadi-session-orchestrator/SKILL.md` names the model rule (`claude-opus-4.6`) and the Four Directions gate (SOUTH/WEST do not edit source; NORTH edits Miadi only). It does **not** explicitly prohibit the orchestrator itself from making implementation edits. The boundary is implied, not enforced by text.

`rise-pde-session-multi-agents-v2-sleep-loop/SKILL.md` states the model rule twice and has good loop discipline, but Phase 6 execution (§6.6) only says "spawn a subagent". It does not explicitly name the four phases — implement, review, revise, validate — as exclusively subagent-owned. An orchestrator reading it could self-execute a "quick fix" without spawning an agent.

**Neither skill has an explicit `## Orchestrator Prohibition` section.**

### 1b. Loop ledger discipline

`loop-state.md` template exists in the sleep-loop skill but is not referenced by `copilot-miadi-session-orchestrator`. When both skills run together (the Miadi session pattern), there is no canonical location declared for the loop ledger, and no rule that every loop iteration must append a ledger row before sleeping.

### 1c. Commit-message refs

Both skills say "include issue references" in commit messages. Neither specifies the exact format (`owner/repo#number`) or requires the loop iteration number (`[pde-loop] iter <N>: ...`) in the `copilot-miadi-session-orchestrator` commits. The two commit conventions are inconsistent across skills.

### 1d. Between-loop steer artifacts

`miaco steer` produces `steers/<timestamp>.md` artifacts in the PDE folder by default (confirmed by `--no-persist` flag). The sleep-loop skill has no mention of steers. Between iterations, steers written by humans or companion agents are invisible to the loop's detection logic (§6.4 only scans for `⏳`, `EXECUTION MANDATE`, `FOLLOW-UP`, `- [ ]`). Steers go unread.

---

## 2. What to Patch vs. What to Introduce as a New Skill

### Patch existing skills

| Skill | Section to patch | Change |
|-------|-----------------|--------|
| `copilot-miadi-session-orchestrator` | `## Hard Rules` | Add rule 11: "The orchestrator MUST NOT touch implementation files. Every implement/review/revise/validate action MUST be executed by a dedicated subagent." |
| `copilot-miadi-session-orchestrator` | `## Phase 5: NORTH Execution` | Replace "Spawn NORTH executors" prose with explicit four-phase subagent list: implement → review → revise → validate, each as a separate spawned agent with scoped file ownership. |
| `copilot-miadi-session-orchestrator` | `## Commit Discipline` | Add: format must be `[pde-loop] iter <N>: <summary> — refs owner/repo#number` when in loop context. |
| `rise-pde-session-multi-agents-v2-sleep-loop` | `§6.4 Detect Execution Mandates` | Add steer detection: `find .pde/<SESSION_UUID>/steers/ -name "*.md" -newer .pde/<SESSION_UUID>/.snapshot-iter-<N>.txt` — parse Response section as a work order candidate. |
| `rise-pde-session-multi-agents-v2-sleep-loop` | `§6.6 Execute Work Orders` | Make four-phase subagent pipeline explicit: agent-implement → agent-review → agent-revise (if review finds issues) → agent-validate. All four use `claude-opus-4.6`. |
| `rise-pde-session-multi-agents-v2-sleep-loop` | `§6.0 Initialize Loop State` | Declare canonical loop ledger path; add mandate that the ledger row MUST be written before sleep (not after). |
| `rise-pde-session-multi-agents-v2-sleep-loop` | `## Companion Files Pattern` table | Add `steers/<timestamp>.md` row: "Between-loop steering prompts from human or companion agents — read during §6.3 Wake & Diff." |

### Introduce as a new lightweight skill

**`miaco-steer-loop-bridge`** — a thin skill (≤60 lines) that encapsulates the steer invocation pattern and instructs any loop-aware agent how to:

1. Invoke `miaco steer` to inject intent mid-loop.
2. Consume steer artifacts written during a sleep window.
3. Promote a steer response into a loop execution mandate.

This belongs as a new skill rather than a patch because the steer workflow is reusable across any sleep-loop skill, not just Miadi sessions.

---

## 3. Exact Behavioral Requirements

### 3a. Subagent-only phases (hard rule)

```
ORCHESTRATOR PROHIBITION (Hard Rule 11 for copilot-miadi-session-orchestrator,
appended to Hard Rules in sleep-loop skill):

The orchestrator MUST NOT write to, create, or delete any file outside of:
  - .pde/<SESSION_UUID>/  (PDE artifacts only)
  - Loop ledger and snapshot files

ALL of the following phases MUST be executed exclusively by spawned subagents
(model: claude-opus-4.6), never by the orchestrator directly:

  Phase IMPLEMENT  — make source-file changes
  Phase REVIEW     — read changed files, produce review-report.md
  Phase REVISE     — apply review findings (separate agent, same file scope)
  Phase VALIDATE   — run tests/build, write validation-iter-<N>.md

If an orchestrator finds itself about to edit a source file, it MUST STOP,
spawn an implement-agent, and wait for that agent's result.
```

### 3b. Loop ledger discipline

```
LOOP LEDGER RULE:

- Ledger file: .pde/<SESSION_UUID>/loop-state.md (initialized at Phase 6.0)
- Before each sleep: append row to the ledger table (status, mandates found,
  steers consumed, commit SHA) — this MUST happen before bash sleep 1500
- After each wake: read the ledger to determine which items are already ✅
- Ledger is source of truth for iteration count — never exceed 10 rows
- If ledger is missing on wake, reconstruct from git log before proceeding
```

### 3c. Commit-message format

```
COMMIT FORMAT (unified across both skills):

  [pde-loop] iter <N>: <≤60-char summary>

  Mandates resolved: <count> | Steers consumed: <count>
  Refs: <owner/repo#number> [when tied to an issue]
  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>

Pre-sleep snapshot commit:
  [pde-loop] iter <N>: pre-sleep snapshot

Session close commit:
  [pde-loop] session close: <N> iters, <M> mandates, <S> steers
```

### 3d. Between-loop steer artifact handling

```
STEER DETECTION (add to §6.3 Wake & Diff):

After each wake, before detecting execution mandates:

1. Find new steer artifacts:
   find .pde/<SESSION_UUID>/steers/ -name "*.md" \
     -newer .pde/<SESSION_UUID>/.snapshot-iter-<N>.txt

2. For each new steer file:
   - Read the "## Response" section
   - If response contains an actionable directive (action verb + target):
     promote to EXECUTION MANDATE in .pde/<SESSION_UUID>/mandates-iter-<N>.md
   - If response is reflective/informational only:
     record in loop-state.md as "steer noted, no mandate" — do not promote

3. Steer files are NEVER overwritten — they are append-only artifacts

STEER INVOCATION PATTERN (for human or companion agent):
  miaco steer \
    --pde <SESSION_UUID> \
    -p "<directive or question>" \
    -e copilot \
    -w /src/Miadi
  # Produces: .pde/<SESSION_UUID>/steers/<timestamp>.md automatically
  # Do NOT use --no-persist — the artifact is required for loop consumption
```

---

## 4. Concrete File-Level Implementation Target List

```
PATCH TARGETS:

/home/mia/.openclaw/workspace/skills/copilot-miadi-session-orchestrator/SKILL.md
  → Hard Rules: add rule 11 (orchestrator prohibition)
  → Phase 5 NORTH: replace prose with explicit 4-phase subagent pipeline
  → Commit Discipline: add unified format block

/home/mia/.openclaw/workspace/skills/rise-pde-session-multi-agents-v2-sleep-loop/SKILL.md
  → Hard Rules table: add rule 10 (orchestrator prohibition, same text)
  → §6.0: declare canonical loop ledger path; add pre-sleep mandate
  → §6.3 Wake & Diff: add steer detection block (steps 1–3 above)
  → §6.4 Detect Execution Mandates: add steer-promotion logic
  → §6.6 Execute Work Orders: make 4-phase subagent pipeline explicit
  → Companion Files Pattern: add steers/<timestamp>.md row

NEW FILE:
/home/mia/.openclaw/workspace/skills/miaco-steer-loop-bridge/SKILL.md
  → New lightweight skill (see §5 below)
```

---

## 5. `miaco steer` — Invocation and Persistence Design

### Invocation pattern

```bash
# Standard between-loop steer (human or companion agent):
miaco steer \
  --pde <SESSION_UUID> \
  -p "Redirect: prioritize the hook refactor before the rispec upgrade" \
  -e copilot \
  -w /src/Miadi

# Output artifact (auto-persisted):
# /src/Miadi/.pde/<SESSION_UUID>/steers/<YYMMDDHHmmss>.md
```

Key flags:
- `--no-persist` is FORBIDDEN in loop sessions — persistence is required for detection.
- `-e copilot` is the default engine; override to `claude` or `codex` when the steer requires deeper reasoning.
- `-w` must point to the repo root where `.pde/` lives (not the workspace root).

### Persistence contract

The `steers/` subdirectory is treated as an append-only journal. Rules:
- Never delete or rename steer files.
- The filename timestamp IS the sort key — detection scans by mtime, not content order.
- After the loop ends, steer files are included in the final loop-summary as a "Steers consumed" count.

### Promotion logic (orchestrator side)

On each wake (§6.3), the orchestrator:

1. Runs `find steers/ -newer .snapshot-iter-<N>.txt` to detect new steers.
2. Reads each new steer's `## Response` section.
3. Applies simple heuristic: if response starts with an imperative verb OR contains a file path, treat as actionable → promote to `mandates-iter-<N>.md`.
4. Otherwise: log as informational in `loop-state.md`.

### New skill outline: `miaco-steer-loop-bridge`

```markdown
---
name: miaco-steer-loop-bridge
description: Encapsulates the miaco steer invocation + artifact consumption
  pattern for any sleep-loop orchestration session. Use when you need to inject
  steering intent into a running PDE loop or teach an agent how to consume steer
  artifacts between iterations.
---

# miaco Steer Loop Bridge

## Invocation (Human / Companion Agent)
miaco steer --pde <UUID> -p "<directive>" -e copilot -w <repo-root>
# --no-persist is FORBIDDEN in loop context

## Artifact Location
.pde/<UUID>/steers/<YYMMDDHHmmss>.md

## Loop Consumption (Orchestrator, on each wake)
1. find .pde/<UUID>/steers/ -name "*.md" -newer .snapshot-iter-<N>.txt
2. Read ## Response section of each new file
3. Imperative verb or file path → promote to mandates-iter-<N>.md
4. Reflective/informational → log in loop-state.md, no mandate
5. Never overwrite or delete steer files

## Persistence Rules
- Steer files are append-only archaeology
- Include steer count in every post-execution commit message
- Loop summary must report: steers received, steers promoted, steers noted

## Integration Points
- rise-pde-session-multi-agents-v2-sleep-loop §6.3 (detection)
- rise-pde-session-multi-agents-v2-sleep-loop §6.4 (promotion)
- copilot-miadi-session-orchestrator §Phase 5 (steer-aware NORTH gate)
```

---

## 6. Recommended NORTH Executor Sequence

The following subagents should be spawned by a NORTH executor to apply this plan:

| Agent | Scope | Output |
|-------|-------|--------|
| `patch-orchestrator-skill` | `copilot-miadi-session-orchestrator/SKILL.md` | Rule 11 + 4-phase NORTH + commit format |
| `patch-sleep-loop-skill` | `rise-pde-session-multi-agents-v2-sleep-loop/SKILL.md` | §6.0 ledger, §6.3–6.4 steer detection, §6.6 4-phase, companion table |
| `create-steer-bridge-skill` | `skills/miaco-steer-loop-bridge/SKILL.md` (new file) | Full new skill content |

All three agents must use `model: "claude-opus-4.6"`. File ownership is exclusive — no two agents touch the same file.

---

*Memo authored by Copilot CLI scout. Suitable for direct consumption by NORTH executor in Miadi PDE session `3fe8b9b3`.*
