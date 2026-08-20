# Foundations: HAWK — Hierarchical Agent WorKflow

**Topic slug:** `hAWK`  
**Generated:** 2026-08-20  
**Method:** deep-research-foundations  
**Stewardship:** Kherix (rigor) · MiaClaw (structure/routing) · AvaClaw (relational framing)  
**Issue:** jgwill/Miadi#629

This packet houses the academic and engineering foundation behind Miadi A2A v2.
Its primary anchor is Cheng et al.'s **HAWK** framework and its CreAgentive
multi-agent novel-generation prototype. Before this packet, Miadi carried the
paper and implementation references, but not a dedicated foundation explaining
what came from HAWK, what Miadi added, and where the evidence stops.

## Primary anchor

- Cheng, Y., Xu, Y., Yu, C., & Zhao, Y. (2025). *HAWK: A Hierarchical
  Workflow Framework for Multi-Agent Collaboration*. arXiv:2507.04067v1.
- Local source: `foundations/sources/HAWK/2507.04067v1.pdf`
- Canonical public record: <https://arxiv.org/abs/2507.04067>

HAWK defines five layers, twenty modules, and sixteen architectural interfaces.
CreAgentive demonstrates that structure through an iterative creative-writing
workflow with long- and short-term goals, candidate trajectory selection,
versioned story state, and an explicit ending check.

## Files

| File | Role |
|---|---|
| `context-layer.md` | vocabulary, research fields, provenance, and placement |
| `intent-understanding.md` | why the packet exists and the tension it resolves |
| `hierarchical-agent-workflow-architecture.md` | five layers, twenty modules, and sixteen interfaces |
| `creative-narrative-orchestration.md` | CreAgentive's narrative loop, rubric, memory, and evidence |
| `contract-translation-and-cautions.md` | HAWK-derived versus Miadi-authored contracts and limits |
| `synthesis.md` | actionable crosswalk for A2A v2 and Storyweaver |
| `source-ledger.yaml` | live-verified provenance and source roles |

## Miadi consumption map

- `rispecs/a2a/06-hawk-inspired-next-gen.spec.md` — architectural translation.
- `packages/a2a-contracts/` — Miadi-authored TypeScript contracts for I1–I16.
- `lib/a2a-v2/` and `app/api/a2a/v2/` — typed coordination over Miadi's existing
  broker and HTTP boundary.
- `packages/episodic-memory-schema/` — Miadi's durable narrative-memory
  interpretation of HAWK's versioned environment and character state.

## Boundary statement

HAWK is an architectural preprint and CreAgentive is a partial proof of
concept. The paper does **not** specify wire schemas, delivery guarantees,
authorization rules, or production-ready transport. Those are Miadi design
responsibilities and must remain visibly attributed as such.

