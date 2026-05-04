# Prompt Decomposition

> Engine: **codex** (gpt-5.4-mini)

> Parent PDE: 0f14dbde-7621-4dc5-92c1-e67a4ff428b3

## Four Directions

### 🌅 EAST — Vision

- Define a repeatable install→decompose→tree cycle [98%]
- Keep the workflow reusable across sessions [90%]

### 🔥 SOUTH — Analysis

- Inspect the miaco help output and installation evidence [97%]
- Inspect the parent prompt preservation requirements for Codex [95%]
- Map what the engine discards and why it matters [92%]

### 🌊 WEST — Validation

- Validate child creation rules and lineage preservation [96%]
- Check that the workflow can be repeated in later sessions [94%]

### ❄️ NORTH — Action

- Document the workflow in a playbook [97%]
- Document the PDE tree template [96%]
- Document the discarded-output log [93%]

## Original Prompt

> Child PDE: miaco skill install and PDE operating workflow. From parent input: run 'miaco skill --help', install the skill, run a parent decomposition with engine codex, then create a child PDE for each aspect and present the PDE tree. Decompose tool installation evidence, parent prompt preservation, child creation rules, what was discarded by the engine, and how future sessions should repeat the pattern.

## Primary Intent

**Action:** design
**Target:** the `miaco` skill install and PDE operating workflow
**Urgency:** persistent
**Confidence:** 98%

## Secondary Intents

1. **inspect** — `miaco skill --help` and the skill installation path _(explicit)_
2. **preserve** — the parent prompt and Codex parent decomposition context _(explicit)_
   - depends on: install path inspected
3. **create** — a child PDE for each aspect and present the PDE tree _(explicit)_
   - depends on: parent context preserved
4. **record** — what the engine discarded so later study can reconstruct the workflow _(explicit)_
   - depends on: Codex parent decomposition completed
5. **standardize** — the pattern for future sessions to repeat _(explicit)_
   - depends on: workflow artifacts drafted
6. **separate** — installation evidence from reusable workflow rules _(implicit)_
   - depends on: workflow rules defined

## Context Requirements

### Files Needed
- /usr/local/src/ironsilk/.agents/skills/miaco/SKILL.md
- /usr/local/src/ironsilk/AGENTS.md

### Tools Required
- miaco skill --help
- codex
- git
- apply_patch
- rg
- sed

### Assumptions
- The `miaco` skill is installable in this environment.
- Codex parent decomposition is the intended engine for the parent step.
- Child PDEs should preserve lineage to the parent prompt.
- Discarded engine output is useful as provenance.
- Future sessions should follow the same pattern.
- The workflow belongs in repo guidance, not only in transient chat.

## Expected Outputs

### Artifacts
- miaco-pde-workflow.md
- pde-tree-template.md
- discard-log-template.md

### Updates
- ./AGENTS.md

### Communications
- PDE tree presentation

## Action Stack

- [ ] Clarify the desired repeatable workflow
- [ ] Inspect `miaco skill --help` and the install path (depends on: workflow clarified)
- [ ] Preserve the parent prompt and decomposition context for Codex (depends on: install path inspected)
- [ ] Validate child creation rules and discarded-output capture (depends on: parent context preserved)
- [ ] Draft the workflow playbook and templates (depends on: validation complete)
- [ ] Update `./AGENTS.md` with the repeat pattern (depends on: workflow drafted)
- [ ] Present the PDE tree template for reuse (depends on: workflow documented)

## Ambiguity Flags

- **"It is unclear whether the skill should be installed immediately or documented first."**
  - Suggestion: Specify whether the install step is expected to run now or remain as a recorded instruction.
- **"The storage location for discarded engine output is not defined."**
  - Suggestion: Choose a canonical log file or section for discarded content and provenance notes.
- **"It is unclear whether the PDE tree should be created before or after the installation step."**
  - Suggestion: State the exact order if the tree must depend on the install or on the parent decomposition first.
- **"The phrase 'future sessions should repeat the pattern' does not define whether repetition means the same template, the same commands, or the same issue/commit structure."**
  - Suggestion: Clarify which parts are mandatory and which are only guidance.
- **"It is unclear whether the workflow should live only in `./AGENTS.md` or also in a separate playbook."**
  - Suggestion: Decide if the workflow is repository guidance, a standalone document, or both.
