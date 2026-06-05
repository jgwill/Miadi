# v0.claude Starter Packet — Miadi-Agent Coordination Surfaces

Updated: 2026-05-18T19:36:10-04:00
Branch anchor: `feat/miadi-agent-runtime-250`
Repo anchor: `/usr/local/src/mightyeagle`
Issue anchors: `jgwill/Miadi#250`, `#256`, `#261`, `#239`

## What this packet is for

Scaffold from the settled contract instead of waiting for every downstream artifact to be perfect.

The immediate aim is to reduce coordination drift across Kherix, MiaClaw, AvaClaw, and Guillaume while preserving the thin Miadi-agent runtime boundary already being specified under `rispecs/miadi-code/miadi-agent/contracts/`.

## Settled boundary answers

### 1) Aspiration register

Treat the aspiration register as a first-class durable artifact separate from chronicle archaeology.

- **Chronicle** records what happened.
- **Aspiration register** holds desired states, tensions, hypotheses, open directional bets, and future-facing intent.
- Cross-link both with `trace_id` rather than collapsing them into one artifact type.

### 2) Responsibility split

- **Kherix** = authority contracts / launch-orchestration / inbox trust
- **MiaClaw** = lineage architecture / chronicle-PDE-provenance / naming discipline
- **AvaClaw** = observable surfaces / canvas-peek / consultation capture / SMCraft modeling
- **Guillaume** = boundary approvals and final guard decisions

### 3) PDE status

Keep PDE first-class for now as a typed family inside chronicle lineage.

- Do not demote PDE to an incidental annotation.
- Do not make PDE the whole substrate either.
- Chronicle records PDE-related events and lineage links.
- PDE artifacts retain their own meaning and structure.

### 4) Inbox authority posture

Start with **append-and-adjudicate only**.

Allowed immediately if explicitly whitelisted:
- `receipt`
- `ack`
- `route`
- `needs-review`

Not allowed yet without a tighter authority contract and explicit human-approved scope:
- semantic/execution state transitions
- autonomous promotion of work to completed/executed states
- authority-bearing mutation of chronicle, aspiration, or PDE meaning

## Working artifact families

These are the useful starter families for implementation and modeling. Keep namespaces separate.

### Chronicle event
- id: `chr_<ulid>`
- links: `trace_id`, `correlation_id`, `parent_event_id`, `artifact_refs[]`
- role: append-only record of runtime/orchestration events

### Aspiration register entry
- id: `asp_<ulid>`
- links: `trace_id`, `related_event_ids[]`, `related_pde_ids[]`, `related_git_refs[]`
- role: desired state, tension, hypothesis, directional note

### PDE artifact
- id: `pde_<ulid>`
- links: `trace_id`, `source_event_id`, `parent_pde_id`, `lineage_refs[]`
- role: structured decomposition/provenance artifact family

### Inbox message
- id: `ibx_<provider>_<native-id-or-ulid>`
- links: `trace_id`, `authority_scope_id`, `reply_to_id`, `source_event_id`
- role: inbound/outbound append-only message envelope with adjudication metadata

### Git / branch / PR artifact
- id: `git_<repo>_<branch-or-pr>_<sha-or-ulid>`
- links: `trace_id`, `commit_sha`, `related_event_id`, `related_pde_id`
- role: repo-grounded lineage reference

### Canvas / peek projection
- id: `cnv_<ulid>`
- links: `trace_id`, `source_refs[]`
- role: observable read-model projection only; not authority-bearing storage

## Implementation guardrails

- Keep Miadi-owned code thin, per the existing launch/orchestration/responsibility contract set.
- Do not let canvas/peek become a writable source of truth.
- Do not let provider-specific behavior leak into Miadi persistence.
- Do not promote A2A/IA2A from historical material to production substrate without a fresh validated contract.
- Prefer visible artifacts and replayable lineage over chat-only conclusions.

## First implementable surfaces

1. **Durable lane registry / coordination board**
   - explicit session keys
   - owners
   - requested artifacts
   - current status

2. **Aspiration register draft schema**
   - enough to separate future intent from chronicle archaeology
   - trace-linked, not tightly coupled to one storage backend yet

3. **Inbox authority draft scope**
   - append-only envelope
   - adjudication markers
   - whitelist for low-risk transitions only

4. **Canvas / peek read-model draft**
   - projection of active lanes, requested artifacts, and trace-linked status
   - never the canonical source of truth

5. **SMCraft consultation-loop package**
   - revised states
   - state diagram
   - one codex-ready implementation wedge

## Visible result rule for this wave

Every lane should return at least one artifact that can be pointed to directly by path, issue number, or diagram name. No lane should end as a purely conversational thread.
