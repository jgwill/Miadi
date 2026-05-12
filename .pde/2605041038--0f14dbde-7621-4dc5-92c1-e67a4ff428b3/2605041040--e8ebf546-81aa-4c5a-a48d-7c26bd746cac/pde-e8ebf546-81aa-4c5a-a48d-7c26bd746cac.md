# Prompt Decomposition

> Engine: **codex** (gpt-5.4-mini)

> Parent PDE: 0f14dbde-7621-4dc5-92c1-e67a4ff428b3

## Four Directions

### 🌅 EAST — Vision

- Define the smallest useful tracker shape for cherry-pick maintenance [95%]
- Keep the design aligned with parent issue traceability instead of drifting into automation [70%] _(implicit)_

### 🔥 SOUTH — Analysis

- Inspect the `903e47e` submodule baseline and the repo safety rules [94%]
- Map where source commit, target repo/submodule, and issue references already exist [87%]
- Identify where QMD rebuild and embedding states should be represented [82%]

### 🌊 WEST — Validation

- Validate that the tracker can be maintained without `git add .` [93%]
- Check that each entry is traceable from source commit to validation [90%]

### ❄️ NORTH — Action

- Draft the ledger/checklist/graph schema [96%]
- Define the cherry-pick update flow through QMD rebuild, embedding, and validation [91%]
- Produce the child PDE summary for the parent issue [94%]

## Original Prompt

> Child PDE: Cherry-pick and submodule tracking for jgwill/Miadi. From parent input: conceive something simple that maintains which commits need to be cherry-picked, for example into the jgwill/Miadi submodule, so main gets qmd update and embedding done. Decompose a minimal ledger/checklist/graph relationship that tracks source commit, target repo/submodule, related issue, QMD rebuild status, embedding status, and validation. Grounding observed: /home/mia/workspace has repos/jgwill/Miadi as a submodule at 903e47e; current IronSilk repo is jgwill/Miadi and has git safety rules forbidding git add . and requiring issue anchors.

## Primary Intent

**Action:** design
**Target:** a minimal cherry-pick tracking ledger/checklist/graph for `jgwill/Miadi` submodule maintenance
**Urgency:** persistent
**Confidence:** 97%

## Secondary Intents

1. **define** — the tracker schema with source commit, target repo/submodule, related issue, QMD rebuild status, embedding status, and validation fields _(explicit)_
2. **align** — the tracker with the repo safety rules that forbid `git add .` and require issue anchors _(explicit)_
   - depends on: repo safety rules
3. **inspect** — the current submodule baseline at `903e47e` in `/home/mia/workspace/repos/jgwill/Miadi` _(explicit)_
4. **gate** — QMD rebuild and embedding completion as explicit statuses in the tracking model _(explicit)_
   - depends on: schema draft
5. **validate** — source-commit-to-target traceability and manual maintainability _(explicit)_
   - depends on: schema and status fields
6. **ensure** — the tracker stays parent-oriented and lightweight rather than becoming a separate automation layer _(implicit)_
   - depends on: parent issue context

## Context Requirements

### Files Needed
- ./AGENTS.md
- .gitmodules
- /home/mia/workspace/repos/jgwill/Miadi

### Tools Required
- git
- gh
- rg
- apply_patch

### Assumptions
- The `903e47e` submodule baseline is the correct grounding point for this child task.
- `jgwill/Miadi` is the current IronSilk repo, so its safety rules apply here.
- Git safety rules in `AGENTS.md` are binding and include no `git add .` usage.
- Issue anchors are the required linkage mechanism for tracking and later cherry-pick decisions.
- QMD rebuild and embedding completion are downstream gates for marking a cherry-pick candidate done.
- The tracker is intended to be a small, manually maintainable artifact rather than automation.

## Expected Outputs

### Artifacts
- cherry-pick-ledger.md
- validation-checklist.md

### Communications
- Parent issue checklist update with source-commit → target-submodule → issue-anchor linkage
- GitHub issue note for QMD rebuild and embedding status gates

## Action Stack

- [ ] Clarify the smallest useful representation for cherry-pick tracking
- [ ] Inspect the current submodule baseline at `903e47e` and the repo safety rules (depends on: tracker scope clarified)
- [ ] Map the required tracker fields and issue-anchor conventions (depends on: baseline and rules inspected)
- [ ] Validate that the design can stay manual, traceable, and compatible with `git add .` restrictions (depends on: tracker fields identified)
- [ ] Draft the ledger/checklist/graph schema (depends on: validation complete)
- [ ] Define the cherry-pick update flow for candidates, QMD rebuilds, embedding status, and validation (depends on: schema drafted)
- [ ] Emit the child PDE summary for the parent issue (depends on: workflow defined)

## Ambiguity Flags

- **"The prompt does not specify whether the tracker should be a Markdown ledger, a YAML/JSON schema, or a graph file."**
  - Suggestion: Choose one canonical format and treat the others as optional views.
- **"It is unclear whether the tracker should live in the IronSilk repo, the `jgwill/Miadi` submodule, or an issue thread."**
  - Suggestion: Pick one canonical home and mirror only if needed.
- **"Validation is underspecified: it could mean review, test execution, or issue-state confirmation."**
  - Suggestion: Define the validation gate explicitly.
- **"The status fields for QMD rebuild and embedding could be booleans, timestamps, or multi-step states."**
  - Suggestion: Choose a single state model and keep it consistent.
- **"The relationship between the `903e47e` baseline and future cherry-picks is not fully stated."**
  - Suggestion: Confirm whether `903e47e` is only the reference baseline or also the first tracked source.
