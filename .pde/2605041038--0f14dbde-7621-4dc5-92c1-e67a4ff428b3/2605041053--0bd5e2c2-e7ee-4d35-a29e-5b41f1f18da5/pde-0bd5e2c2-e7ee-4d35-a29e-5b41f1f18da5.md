# Prompt Decomposition

> Engine: **codex** (gpt-5.4-mini)

> Parent PDE: 0f14dbde-7621-4dc5-92c1-e67a4ff428b3

## Four Directions

### 🌅 EAST — Vision

- Separate parent-derived IronSilk mission work from the cross-repo mia-code context-layer influence [96%]
- Treat layered artifacts as an evolution of the archaeology workflow rather than a final feature set [91%] _(implicit)_

### 🔥 SOUTH — Analysis

- Inspect the QMD evidence from the mia-code PDE Context Layer specification [97%]
- Map raw provenance transcript, synthesized wiki orientation, and typed state shard to the existing PDE children [95%]
- Check the related issue trail in `#296`, `#50`, `#250`, and `#252` [92%]

### 🌊 WEST — Validation

- Verify the refinement stays draft-only and does not introduce final feature commitments [98%]
- Check that the traceability and evidence children remain reconstructable from the new layered model [94%]

### ❄️ NORTH — Action

- Draft the archaeology workflow refinement [97%]
- Amend the traceability child with layered-artifact slots [95%]
- Amend the ambiguity/QMD evidence child with evidence-register structure [95%]
- Draft the future `./AGENTS.md` contract delta [93%]

## Original Prompt

> Follow-up PDE: QMD-informed evolution after initial IronSilk PDE commit. Evidence from the post-commit QMD pass found the mia-code PDE Context Layer specification: every PDE folder should move toward layered artifacts, including raw provenance transcript, synthesized wiki orientation, and typed state shard. Decompose how this should refine the IronSilk PDE archaeology workflow, the LangGraph-style traceability child, the ambiguity/QMD evidence child, and the future AGENTS.md mission contract without implementing final features yet. Related issues: jgwill/Miadi#296, jgwill/mia-code#50, jgwill/Miadi#250, jgwill/Miadi#252.

## Primary Intent

**Action:** refine
**Target:** the IronSilk PDE archaeology workflow and future `./AGENTS.md` mission contract using QMD-informed context-layer evidence
**Urgency:** session
**Confidence:** 97%

## Secondary Intents

1. **differentiate** — which parts of the parent intent this follow-up advances versus which parts it diverges from through cross-repo influence _(explicit)_
2. **ingest** — the mia-code PDE Context Layer specification and its layered-artifact model _(explicit)_
3. **update** — the LangGraph-style traceability child so it records raw provenance transcript, synthesized wiki orientation, and typed state shard _(explicit)_
   - depends on: layered-artifact model understood
4. **update** — the ambiguity/QMD evidence child so evidence is separated from synthesis and tied back to the QMD pass _(explicit)_
   - depends on: layered-artifact model understood
5. **shape** — the future `./AGENTS.md` mission contract to mention layered artifacts, provenance, and draft-only refinement rules _(explicit)_
   - depends on: advance-vs-diverge boundary established
6. **relate** — this follow-up to `jgwill/Miadi#296`, `jgwill/mia-code#50`, `jgwill/Miadi#250`, and `jgwill/Miadi#252` _(explicit)_
7. **preserve** — draft-only posture and avoid implementing final features yet _(implicit)_
   - depends on: refinement scope established

## Context Requirements

### Files Needed
- ./AGENTS.md
- /etc/claude-code/CLAUDE.md
- rispecs/miadi-code/miadi-agent/SPEC.md
- rispecs/miadi-code/miadi-agent/STATUS.md
- rispecs/miadi-code/miadi-agent/contracts/

### Tools Required
- ./scripts/whispering_inquiry.sh
- gh
- git
- rg
- sed
- apply_patch

### Assumptions
- The mia-code PDE Context Layer specification exists and is a valid source of evidence.
- Its layered-artifact model is intended to influence IronSilk's archaeology workflow.
- The layered artifacts are raw provenance transcript, synthesized wiki orientation, and typed state shard.
- Issue `jgwill/Miadi#296` is the current follow-up anchor for this refinement.
- The traceability and ambiguity/QMD evidence children already exist or are intended to exist.
- The `./AGENTS.md` contract should be refined now but not finalized into implementation details.
- This follow-up is related to the parent mission but not identical to it.

## Expected Outputs

### Artifacts
- pde-archaeology-refinement.md
- layered-artifact-model-note.md
- cross-repo-provenance-map.md

### Updates
- post-commit-workflow.md
- traceability-graph-spec.md
- ambiguity-register.md
- qmd-evidence-register.md
- ./AGENTS.md

### Communications
- issue note linking `jgwill/Miadi#296` with `jgwill/mia-code#50`, `jgwill/Miadi#250`, and `jgwill/Miadi#252`

## Action Stack

- [ ] Differentiate what this follow-up advances versus what it imports from mia-code context-layer work
- [ ] Inspect the mia-code PDE Context Layer specification and related issue trail (depends on: scope differentiated)
- [ ] Map the layered-artifact model onto the existing archaeology, traceability, and evidence children (depends on: evidence inspected)
- [ ] Validate the draft-only boundary and confirm no final features are being committed (depends on: model mapping complete)
- [ ] Draft the refined archaeology workflow (depends on: validation complete)
- [ ] Update the traceability child to carry raw provenance, wiki orientation, and typed state shard (depends on: workflow draft complete)
- [ ] Update the ambiguity/QMD evidence child to preserve evidence separately from synthesis (depends on: workflow draft complete)
- [ ] Draft the `./AGENTS.md` mission contract delta for layered artifacts and provenance (depends on: child refinements complete)

## Ambiguity Flags

- **"It is unclear whether the layered-artifact model should become a new storage standard or only a documentation pattern."**
  - Suggestion: Specify whether the artifact layers are file types, sections within docs, or only conceptual buckets.
- **"The prompt does not say how much of the mia-code context-layer spec should be imported versus merely referenced."**
  - Suggestion: Decide whether the mia-code material is authoritative, advisory, or only inspirational.
- **"The boundary between the parent IronSilk mission and this cross-repo follow-up is not fully explicit."**
  - Suggestion: State whether the follow-up is a direct extension of the parent or a related but separate line of work.
- **"The exact role of issue `jgwill/Miadi#296` is unclear."**
  - Suggestion: Confirm whether `#296` is the canonical follow-up issue, a note thread, or just one evidence point.
- **"It is unclear whether the future `./AGENTS.md` changes should be written now as a delta or only as guidance for later editing."**
  - Suggestion: Choose between a draft contract delta and a later implementation plan.
- **"The prompt does not define how the raw provenance transcript, synthesized wiki orientation, and typed state shard should be linked to the archaeology workflow."**
  - Suggestion: Clarify whether they are sequential layers, parallel artifacts, or separate trace branches.
