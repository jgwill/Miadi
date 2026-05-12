# NCP Decolonized Upgrade — issue #314

Status: scaffold for cloud-agent completion.

## Scope

This file should become an upstream-ready recommendation for `avadisabelle/holisticagnostic-narrative-context-protocol` as vendored through `lib/ncp`.

## Working direction

A decolonized NCP upgrade should make room for plural knowledge systems and accountable storytelling without breaking Miadi runtime boundaries.

Candidate schema concerns:

- provenance of each interpretation
- consent / permission / sensitivity boundaries
- situated voice and narrator position
- community or reviewer authority
- uncertainty and refusal fields
- translation between narrative frameworks
- relational accountability between actors, events, places, stories, and responsibilities
- non-extractive summarization rules

## Candidate fields to evaluate

For Story / Narrative / Story Form / Story Beat objects:

- `provenance`
- `situated_voice`
- `consent_context`
- `review_authority`
- `community_context`
- `knowledge_system_refs`
- `translation_notes`
- `uncertainty`
- `refusal_reason`
- `accountability_links`

## Boundary note

`lib/ncp` should remain schema authority / upstream reference. Miadi runtime should consume stable local surfaces or explicit adapters. If the cloud agent recommends changing that, it must explain the runtime/product/upstream boundary risk and the migration plan.

## Cloud-agent fill-in requested

Please complete this file with:

- concrete JSON examples
- compatibility/migration notes
- validation rules
- upstream PR recommendation
- Miadi local mirror/adaptor impact
