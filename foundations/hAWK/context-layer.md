# Context-Layer — HAWK

**Date:** 2026-08-20

## Shared language

- **HAWK** — the paper's *Hierarchical Agent WorKflow*: a five-layer,
  twenty-module architecture joined by sixteen interfaces.
- **CreAgentive** — the paper's proof-of-concept multi-agent novel-generation
  workflow; it is the main empirical example, not the whole HAWK framework.
- **Layer** — a responsibility boundary: User, Workflow, Operator, Agent, or
  Resource.
- **Module** — a named capability inside a layer, such as Workflow Monitoring,
  Memory, Security, or Agent Discovery.
- **Interface** — an architectural interaction boundary numbered I1–I16. The
  paper describes purposes and adjacency, but not executable wire schemas.
- **Miadi A2A v2** — Miadi's typed contract and coordination surface inspired by
  HAWK. It is distinct from Google's Agent2Agent protocol and from Miadi's
  historical A2A v1 Redis routes.
- **Versioned narrative state** — CreAgentive's per-chapter environment and
  character-memory history. Miadi's `EpisodicMemory` schema is a later local
  interpretation, not a schema published by HAWK.

## Fields in scope (MECE)

1. **Multi-agent systems and workflow architecture** — separation of control,
   execution, lifecycle governance, and resources; module interaction through
   explicit interfaces.
2. **Computational narrative and creative-agent systems** — goal-directed
   chapter generation, trajectory selection, continuity, creative evaluation,
   and ending conditions.
3. **Software contracts, provenance, and operational assurance** — translating
   an architectural diagram into versioned types and runtime behavior without
   overstating source evidence.

Out of scope: implementing every HAWK module, endorsing the paper's broad
cross-domain forecasts, treating one prototype's model rankings as current
deployment guidance, or equating HAWK with a transport protocol.

## Provenance notes

- The primary source is the local arXiv v1 PDF, checked against the public arXiv
  record on 2026-08-20.
- The local PDF SHA-256 is
  `aa4d916fb433a71f709c2d18d8bc4b75eaba40acae2dbc714dbba72eb95679a7`.
- Companion sources are used only to situate HAWK in agent management,
  multi-agent failure analysis, and computational narrative. They do not
  retroactively validate HAWK's experimental claims.
- Repo-local contracts and specs were inspected to separate inherited concepts
  from Miadi-authored payloads and runtime behavior.

## Source quality rules

Prefer the HAWK primary paper for claims about HAWK; primary papers and standards
for surrounding fields; and repository source for current Miadi behavior.
Label prototype measurements as reported rather than independently reproduced.
Do not promote an architectural interface description into a guarantee of
interoperability, security, reliability, or scalability.

## Placement and crosswalk

- Packet: `foundations/hAWK/`.
- Raw primary source: `foundations/sources/HAWK/2507.04067v1.pdf`.
- Root ledger entry: `foundations/source-ledger.yaml` →
  `mas.cheng-2025-hawk`.
- A2A translation: `rispecs/a2a/06-hawk-inspired-next-gen.spec.md`.
- Tracking issue: `jgwill/Miadi#629`.
- QMD indexing terms: `HAWK`, `CreAgentive`, `A2A v2`, `hierarchical agent
  workflow`, `multi-agent narrative generation`.

