# Prompt Decomposition

> Engine: **codex** (gpt-5.5)

> Parent PDE: f17b7b7c-796e-4f99-a894-435c1d54ef31

## Four Directions

### 🌅 EAST — Vision

- Complete the child slice by defining how Operator cockpit should consume tide through @miadi/tide, replacing hardcoded route command construction with a typed boundary that improves tmux session legibility. [97%]

### 🔥 SOUTH — Analysis

- Construct context across the parent PDE, foundation packet, current Claude-written package files, expected client/helper layer, route call sites, and the ironsilk tide runtime as reference only. [95%]

### 🌊 WEST — Validation

- Validate low-risk correctness through typed exports, route path removal, narrow client/helper behavior, documented daemon/socket limits, no overbuilt runtime manager, and clear acceptance signals after Claude reports done. [96%]

### ❄️ NORTH — Action

- Hermes should observe and steer by asking whether each change makes tide legible to Operator cockpit, then verify acceptance signals without taking over Claude’s implementation or committing. [96%]

## Original Prompt

> # ep023 / Branch 1 child PDE: typed @miadi/tide boundary and route hardcoded-path removal
> 
> Parent PDE:
> - uuid: f17b7b7c-796e-4f99-a894-435c1d54ef31
> - path: /a/src/Miadi-18/.pde/2605292010--f17b7b7c-796e-4f99-a894-435c1d54ef31
> 
> Context:
> - Live Claude Code tmux: tide-terminal-workspace-orchestration-67
> - Branch session: 20260529_195626_49fead
> - Foundation packet says the next safe slice is to make Miadi consume tide through a typed boundary rather than three hardcoded route exec strings.
> - Claude has already started writing: branch plan artifact, packages/tide/package.json, packages/tide/src/types.ts. It may continue with a client/helper and route changes.
> 
> Contradiction to hold:
> The operator is lost because many tmux sessions are visible but not structurally legible. The implementation can accidentally repeat that confusion if it only wraps hardcoded CLI calls. The child PDE should ask: does this slice create a durable cockpit boundary that makes tide legible, or just move command strings around?
> 
> Desired child decomposition:
> - EAST <=55 words: what this child completes.
> - SOUTH <=55 words: what context/layers must be constructed.
> - WEST <=55 words: validation gates for low-risk correctness.
> - NORTH <=55 words: how Hermes should observe/steer the live Claude session.
> - Exact acceptance signals Hermes should look for after Claude reports done.
> - Anti-goals / overbuild warnings.
> 
> Constraints:
> - This is a child PDE planning/reflection artifact; do not directly implement code from this process.
> - Keep /usr/local/src/ironsilk as reference only.
> - Keep Ava contextual only.
> - Do not commit/push.
> 

## Primary Intent

**Action:** decompose
**Target:** Branch 1 child PDE: typed @miadi/tide boundary and route hardcoded-path removal
**Urgency:** session
**Confidence:** 99%

## Secondary Intents

1. **align** — child issue intent with parent milestone Operator cockpit consumes tide correctly _(explicit)_
2. **identify** — drift, alignment, and new sub-intents relative to the parent PDE _(explicit)_
   - depends on: child issue intent analysis
3. **articulate** — EAST, SOUTH, WEST, and NORTH child decomposition sections within 55 words each _(explicit)_
   - depends on: alignment with parent milestone
4. **define** — exact acceptance signals Hermes should look for after Claude reports done _(explicit)_
   - depends on: EAST/SOUTH/WEST/NORTH child decomposition
5. **warn** — anti-goals and overbuild risks for the typed @miadi/tide slice _(explicit)_
   - depends on: acceptance signals
6. **preserve** — planning and reflection scope without direct code implementation _(explicit)_
7. **constrain** — /usr/local/src/ironsilk to reference-only use _(explicit)_
8. **keep** — Ava contextual only _(explicit)_
9. **avoid** — commit or push from this process _(explicit)_
10. **observe** — live Claude Code tmux session tide-terminal-workspace-orchestration-67 _(explicit)_
   - depends on: child PDE guidance
11. **assess** — whether implementation creates a durable cockpit boundary or merely moves command strings around _(implicit)_
   - depends on: acceptance signals

## Context Requirements

### Files Needed
- /a/src/Miadi-18/.pde/2605292010--f17b7b7c-796e-4f99-a894-435c1d54ef31
- /a/src/Miadi-18/foundations/terminal-workspace-orchestration/
- /a/src/Miadi-18/packages/tide/package.json
- /a/src/Miadi-18/packages/tide/src/types.ts
- route files containing hardcoded /home/jgi/anaconda3/bin/tide exec strings
- future packages/tide client/helper file if Claude creates one

### Tools Required
- PDE reasoning
- read-only repository inspection
- ripgrep for hardcoded tide path checks
- Hermes live-session observation
- post-Claude acceptance review

### Assumptions
- This artifact is a GitHub issue under parent PDE f17b7b7c-796e-4f99-a894-435c1d54ef31.
- The parent milestone should not be re-decomposed.
- Live Claude Code tmux session tide-terminal-workspace-orchestration-67 exists and is active.
- Branch session is 20260529_195626_49fead.
- The foundation packet identifies a typed boundary as the next safe slice.
- Miadi currently consumes tide through three hardcoded route exec strings.
- Claude has already started branch plan artifact, packages/tide/package.json, and packages/tide/src/types.ts.
- Claude may continue with a client/helper and route changes.
- A durable @miadi/tide boundary is safer than wrapping hardcoded CLI calls.
- /usr/local/src/ironsilk is reference-only.
- Ava is contextual only.
- No commit or push should occur.

## Expected Outputs

### Artifacts
- child PDE decomposition for typed @miadi/tide boundary and route hardcoded-path removal
- acceptance signal checklist for Hermes
- anti-goals and overbuild warnings

### Communications
- GitHub issue-ready child PDE guidance for Hermes observing Claude Code

## Action Stack

- [ ] Scope this artifact as a child GitHub issue under parent PDE f17b7b7c-796e-4f99-a894-435c1d54ef31 without re-decomposing the parent milestone.
- [ ] State alignment with the parent: Operator cockpit consumes tide correctly through a durable @miadi/tide boundary that supports tmux session legibility. (depends on: Scope this artifact as a child GitHub issue under parent PDE f17b7b7c-796e-4f99-a894-435c1d54ef31 without re-decomposing the parent milestone.)
- [ ] Identify new sub-intents: route hardcoded-path removal, typed package/client boundary, acceptance signals, and anti-overbuild warnings. (depends on: State alignment with the parent: Operator cockpit consumes tide correctly through a durable @miadi/tide boundary that supports tmux session legibility.)
- [ ] Map relevant context from the foundation packet, current Claude-started files, possible client/helper work, and route call sites. (depends on: Identify new sub-intents: route hardcoded-path removal, typed package/client boundary, acceptance signals, and anti-overbuild warnings.)
- [ ] Define validation gates for low-risk correctness: no hardcoded /home/jgi/anaconda3/bin/tide route exec strings, typed @miadi/tide exports, thin client/helper, documented daemon/socket boundary, and no commit/push. (depends on: Map relevant context from the foundation packet, current Claude-started files, possible client/helper work, and route call sites.)
- [ ] Write EAST, SOUTH, WEST, and NORTH child decomposition sections, each concise and centered on the live Claude session. (depends on: Define validation gates for low-risk correctness: no hardcoded /home/jgi/anaconda3/bin/tide route exec strings, typed @miadi/tide exports, thin client/helper, documented daemon/socket boundary, and no commit/push.)
- [ ] Produce exact Hermes acceptance signals and anti-goals/overbuild warnings for after Claude reports done. (depends on: Write EAST, SOUTH, WEST, and NORTH child decomposition sections, each concise and centered on the live Claude session.)

## Ambiguity Flags

- **"The route files containing the three hardcoded exec strings are not named."**
  - Suggestion: Identify the exact route files or allow Hermes to locate them with repository search.
- **"The exact expected API shape of the typed @miadi/tide boundary is not specified."**
  - Suggestion: Clarify whether the boundary should expose command builders, a client object, typed request/response models, or a narrower helper API.
- **"The meaning of 'low-risk correctness' is partly implicit."**
  - Suggestion: Define whether low-risk means typecheck-only, tests, smoke validation, route behavior parity, or no runtime behavior change beyond path removal.
- **"The phrase 'Hermes should observe/steer' does not specify the allowed intervention level."**
  - Suggestion: Clarify whether Hermes may leave comments, ask Claude questions, request diffs, or only record acceptance observations.
- **"The anti-goals and overbuild warnings are requested but not enumerated."**
  - Suggestion: List specific prohibited expansions such as daemon orchestration, socket lifecycle management, tmux UI redesign, broad route refactors, or ironsilk code import.
