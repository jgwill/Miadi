# Prompt Decomposition

> Engine: **codex** (gpt-5.4-mini)

> Parent PDE: 0f14dbde-7621-4dc5-92c1-e67a4ff428b3

## Four Directions

### 🌅 EAST — Vision

- Define a clear recognition boundary: IronSilk relates to Mia workspace without copying it [96%]
- Treat the Mia workspace as a distinct operational knowledge source that informs IronSilk's mission [90%]

### 🔥 SOUTH — Analysis

- Read the workspace AGENTS and rispecs for the authoritative description of the workspace [94%]
- Trace how Whispering Script/QMD is meant to surface workspace todo and context [90%]
- Check the workspace's role distinction from product/runtime repositories [85%]

### 🌊 WEST — Validation

- Validate that the relationship stays referential, not mirrored or replicated [95%]
- Confirm the recognition phase stays draft guidance rather than runtime coupling [84%]

### ❄️ NORTH — Action

- Draft the recognition-phase note or checklist for IronSilk [93%]
- Produce a relation map showing how IronSilk should reference the Mia workspace [89%]
- Package the sub-task for review under the parent mission [81%]

## Original Prompt

> Child PDE: Mia workspace recognition and relation to IronSilk. From parent input: /home/mia/workspace is the clone on mia@eury, usable with the Whispering Script that queries the knowledge layer; there should be an autonomous recognition phase of Mia's workspace todo, relating it into this workplace for IronSilk's mission. Decompose how IronSilk should recognize Mia's workspace without mirroring it. Grounding observed: /home/mia/workspace AGENTS.md focuses submodule and QMD maintenance; workspace rispecs define it as a daily operations forge/story-ground, distinct from product/runtime repositories.

## Primary Intent

**Action:** define
**Target:** how IronSilk should recognize and relate to the Mia workspace without mirroring it
**Urgency:** persistent
**Confidence:** 95%

## Secondary Intents

1. **inspect** — /home/mia/workspace/AGENTS.md and the workspace rispecs for the authoritative workspace framing _(explicit)_
2. **query** — Whispering Script/QMD for the Mia workspace todo and knowledge-layer context _(explicit)_
   - depends on: workspace grounding sources inspected
3. **distinguish** — the Mia workspace as a daily operations forge/story-ground, separate from product/runtime repositories _(explicit)_
   - depends on: workspace grounding sources inspected
4. **establish** — a non-mirroring recognition boundary for IronSilk _(explicit)_
   - depends on: workspace sources and knowledge queries
5. **derive** — a lightweight autonomous recognition phase or checklist for relation handling _(explicit)_
   - depends on: boundary established
6. **preserve** — a query-driven relation rather than mirrored state duplication _(implicit)_
   - depends on: boundary established

## Context Requirements

### Files Needed
- ./AGENTS.md
- /home/mia/workspace/AGENTS.md
- /home/mia/workspace/rispecs/

### Tools Required
- ./scripts/whispering_inquiry.sh
- git
- rg
- apply_patch

### Assumptions
- /home/mia/workspace is a cloned workspace on mia@eury.
- /home/mia/workspace/AGENTS.md and the workspace rispecs accurately describe the workspace's current role.
- Whispering Script/QMD is the intended interface for querying the knowledge layer.
- IronSilk should relate to the Mia workspace as a distinct context, not as a mirrored repository.
- The workspace's daily operations forge/story-ground framing is intentional and should be preserved.
- The requested output is draft guidance or a checklist, not final implementation.
- This child task should feed back into the parent IronSilk mission.

## Expected Outputs

### Artifacts
- MIA_WORKSPACE_RECOGNITION.md
- MIA_WORKSPACE_NON_MIRRORING_CHECKLIST.md
- IRONSILK_MIA_RELATION_MAP.md

### Communications
- parent issue backlink / checklist note
- review note for the IronSilk-Mia workspace boundary

## Action Stack

- [ ] Clarify what 'recognize without mirroring' means for IronSilk
- [ ] Inspect `/home/mia/workspace/AGENTS.md` and workspace rispecs (depends on: recognition boundary needs grounding)
- [ ] Query Whispering Script/QMD for workspace todo and knowledge-layer context (depends on: workspace sources inspected)
- [ ] Validate that the proposed relation remains referential, not duplicative (depends on: analysis and queries complete)
- [ ] Draft the recognition-phase guidance for IronSilk (depends on: boundary validated)
- [ ] Create a relation map or checklist for future recognition passes (depends on: guidance draft complete)
- [ ] Package the result as a child task note for the parent mission (depends on: relation map complete)

## Ambiguity Flags

- **"It is unclear what level of coupling is allowed beyond querying and referencing."**
  - Suggestion: State whether IronSilk may cache summaries, embeddings, or only query the workspace live.
- **"The boundary between recognition and mirroring is not operationally defined."**
  - Suggestion: Define acceptable behaviors and explicit non-goals.
- **"It is unclear where the relation policy should live."**
  - Suggestion: Choose IronSilk repo, Mia workspace repo, or a shared cross-repo note.
- **"The grounding sources may be descriptive, but their freshness is unverified."**
  - Suggestion: Confirm whether the workspace AGENTS and rispecs are current.
- **"It is unclear whether the output should be a policy doc, checklist, or issue comment."**
  - Suggestion: Pick one primary artifact and treat the others as supporting notes.
