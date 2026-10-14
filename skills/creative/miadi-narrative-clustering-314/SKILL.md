---
name: miadi-narrative-clustering-314
description: Use when working on jgwill/Miadi#314 narrative clustering, Story Forms, Story Beats, Miadi Chronicle enrichment, and decolonized NCP upgrade recommendations.
version: 1.0.0
author: Iris / Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [miadi, narrative, triage, story-forms, story-beats, chronicle, ncp]
    related_skills: [miadi-python-typescript-parity-rise]
---

# Miadi Narrative Clustering #314

## Overview

This skill guides agents working on `jgwill/Miadi#314`, especially when reviewing Miadi's narrative mechanisms, webhook-derived narrative artifacts, Story Forms, Story Beats, Miadi Chronicle practices, and the Narrative Context Protocol (`lib/ncp`) upgrade path.

The core move is to treat narrative clustering as both triage and story enrichment. A GitHub webhook, issue update, push payload, agent report, or PDE artifact is not only an event to classify. It may also be a Story Beat inside a longer Story Form that Miadi can use to understand and refactor herself.

## When to Use

Use this skill when:

- assigned issue `jgwill/Miadi#314` or related narrative clustering work
- reviewing `miadi_py/routes/*narrative*` or TypeScript narrative surfaces
- designing webhook-to-triage or webhook-to-story pipelines
- proposing `lib/ncp` / `avadisabelle/holisticagnostic-narrative-context-protocol` upgrades
- connecting Miadi Chronicle artifacts to Story Forms and Story Beats
- deciding how narrative buckets should route to issues, milestones, PDEs, agents, or specs

Do not use this skill for unrelated creative writing unless it affects Miadi's narrative architecture or issue/PDE orchestration.

## Required Workpack

Start from:

- `rispecs/narrative-clustering-314/README.md`
- `rispecs/narrative-clustering-314/OPTIONAL_PROMPT.md`
- `rispecs/narrative-clustering-314/story-forms-and-beats-rise.md`
- `rispecs/narrative-clustering-314/inventory.md`
- `rispecs/narrative-clustering-314/triage-model.md`
- `rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
- `rispecs/narrative-clustering-314/implementation-plan.md`
- `rispecs/narrative-clustering-314/followup-report.md`

Keep #314 outputs under `rispecs/narrative-clustering-314/` unless a code/spec change belongs elsewhere.

## Investigation Anchors

Narrative/NCP/spec anchors:

- `narrative-map.md`
- `lib/ncp/docs/narrative-context-protocol-schema.md`
- `lib/ncp/docs/terminology/02.appreciations-of-narrative.md`
- `lib/ncp/docs/terminology/03.narrative-functions.md`
- `lib/ncp/__llms/llms-narrative-remixing.txt`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`
- `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md`
- `rispecs/skills/mcp/03-narrative-creation.spec.md`
- `rispecs/skills/mcp/05-github-narrative-bridge.spec.md`

Runtime/API/UI anchors:

- `miadi_py/routes/github_narrative_integration.py`
- `miadi_py/routes/narrative_bridge.py`
- `miadi_py/routes/narrative_bridge_beats.py`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_performance.py`
- `mcp_server/src/tools/narrative-bridge-tools.ts`
- `mcp_server/src/tools/narrative-performance-tools.ts`
- `app/docs/narrative-beats.md`
- `components/live-story-monitor/narrative-mirror.tsx`
- `samples/issues/`
- `samples/push/`

## Story Forms + Story Beats

Use this distinction:

- Narrative Bucket: operational triage grouping.
- Story Form: durable arc/pattern that groups related events, issues, commits, PDEs, and agent interventions around a purpose/tension.
- Story Beat: a time-bound event or transition inside a Story Form.

A bucket may become a Story Beat, attach to an existing Story Form, create a new Story Form, or remain operational-only.

When proposing schema fields, include:

- raw evidence links
- issue/milestone/PDE refs
- provenance
- situated voice
- consent or sensitivity context
- human/agent review status
- uncertainty/refusal fields
- next routes

## Python / TypeScript Parity Rule

The Python narrative routes are parity surfaces for the TypeScript app's behavior. It is acceptable to improve Python parity first, but every recommendation must say one of:

- Python parity only, no TypeScript equivalent needed because TypeScript is being retired.
- Python first, then reverse parity required in TypeScript.
- TypeScript first, then Python parity required.
- Shared schema/contract change required before either side should move.

Never silently create a stronger Python narrative path while leaving TypeScript unable to do the same thing unless the plan explicitly retires or replaces the TypeScript surface.

## Decolonized NCP Upgrade Criteria

Treat decolonization as accountable schema design, not tone. Recommendations should name concrete fields and validation behavior for:

- provenance and source community/context
- consent and sensitivity boundaries
- situated voice / narrator position
- review authority
- plural knowledge systems
- translation between story frameworks
- uncertainty and refusal
- relational accountability
- non-extractive summarization

Keep `lib/ncp` as upstream schema authority unless the implementation plan explicitly changes that boundary.

## Verification Checklist

- [ ] Outputs are under `rispecs/narrative-clustering-314/`
- [ ] `followup-report.md` is completed for Iris
- [ ] Story Forms and Story Beats are addressed, not only generic clustering
- [ ] Python / TypeScript parity is explicitly assessed
- [ ] NCP upgrade recommendation is concrete and upstream-ready
- [ ] Raw event evidence remains linked to narrative interpretation
- [ ] Commit message references `#314`
