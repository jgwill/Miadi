# Context Layer — Event-Driven Documentation

## Shared language / canonical terms

- **event-driven documentation** — documentation authored by a platform's event
  stream rather than by scheduled or manual edits
- **becoming-model** — the source-of-truth read-model of what the platform is
  now, folded from events
- **fold** — the deterministic, delivery-idempotent update of the becoming-model
  by one event
- **deterministic transcription** — same model → same rendered surfaces; extends
  "transcribed, not composed" (`jgwill/Miadi#493`) to machine cadence
- **open gate** — a fact the workflow could not verify, rendered visibly rather
  than invented
- **MAPE-K** — monitor / analyze / plan / execute over a shared knowledge model
  (autonomic computing loop shape)

## Fields in scope (MECE)

1. Event-Driven Architecture (EDA) — *new here*
2. Autonomic computing / MAPE-K — *new here*
3. Knowledge organization & provenance — *reused*
4. Information visualization & exposure — *reused*
5. Multi-agent systems & orchestration — *reused*

Fields 1–2 are grounded in this packet's `synthesis.md` + `source-ledger.yaml`.
Fields 3–5 are grounded by crosswalk, not re-research.

## Reuse crosswalk

| This packet's field | Reused packet | What it already grounds |
|---------------------|---------------|--------------------------|
| provenance of the becoming-model | `foundations/knowledge-organization-archives-and-provenance/` | source ledgers, provenance chains, archival packages |
| exposure of rendered surfaces | `foundations/content-visualization-and-exposure/` | progressive disclosure, visual hierarchy, audience-aware exposure |
| read-only subscriber beside the herd | `foundations/multi-agent-systems-and-software-orchestration/` | autonomy, reactivity, orchestration vs. choreography |

## Source quality rules

Prefer standards, primary literature, and strong practitioner engineering
writing. This packet is authored at `training-knowledge` verification: sources
are named from established literature and marked `verified: false` until a live
pass confirms them before external transmission.

## Repo placement & indexing

- Local packet root: `foundations/event-driven-documentation/` (consumed in this
  repo, where the workflow is realized).
- Mighty Eagle may reference this packet from a higher-level registry/crosswalk.
- QMD may index and federate it alongside the reused packets.

## Related issues / specs / artifacts

- `jgwill/Miadi#530` — event-driven documentation workflow (next-cycle goal; this packet's tracking issue)
- `jgwill/Miadi#529` — Atlas (first realization)
- `jgwill/Miadi#493` — transcription doctrine
- `jgwill/Miadi#402` — MAPE-K in runtime specs
- `jgwill/Miadi#135` — EDA research
- `jgwill/Miadi#456` — webhook review-loop pack
- `jgwill/Miadi#499` — package substrate (a fold source)
- RISE spec: `rispecs/event-driven-documentation/00-event-driven-documentation-workflow.spec.md`
- Ingress spec: `rispecs/miadi-code/miadi-agent/herd-runtime/02-gateway-webhook-ingress.spec.md`
