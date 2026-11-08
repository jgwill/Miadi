# Intent-Understanding — HAWK

**Date:** 2026-08-20

## Why this packet exists now

Miadi A2A v2 already names HAWK as its architectural source. The paper was
stored under `foundations/sources/`, registered in the Storyweaver source
ledger, and translated into a RISE spec and TypeScript package. What was missing
was the normal foundations packet that makes that lineage readable and
auditable in one place.

## Audience

- A2A contract and runtime maintainers.
- Storyweaver and episodic-memory authors using CreAgentive-derived patterns.
- Reviewers deciding which HAWK ideas are evidence, inspiration, or unfinished
  implementation work.
- Consumers of `@miadi/foundations` who need the source context without this
  checkout.

## Desired outcome

HAWK becomes a first-class Miadi foundation: packaged, searchable, and explicit
about both its contribution and its limits. A maintainer should be able to tell
which A2A v2 structures came from the paper and which were authored by Miadi
without reverse-engineering code history.

## Current reality

- `@miadi/a2a-contracts` implements typed request/response payloads for I1–I16.
- `lib/a2a-v2` wraps those types around the historical Redis broker.
- `app/api/a2a/v2` exposes authenticated inbox, send, health, and worker-stop
  surfaces.
- The paper provides architecture and a partial creative-writing prototype, but
  no transport, payload schema, delivery semantics, or authorization contract.
- The foundation lived as one source-ledger entry and a raw PDF, not as a packet
  consumable through `@miadi/foundations`.

## Structural tension

**Desired:** A2A v2 has durable, inspectable scholarly lineage and can evolve
without losing the distinction between source architecture and local contract.

**Current:** HAWK's name is embedded throughout code and specs, while the
reasoning that connects paper to implementation is scattered and easy to
overstate.

The tension resolves by giving HAWK its own packet and making the translation
boundary part of the foundation itself.

## Decisions this packet strengthens

1. Which layer owns intake, planning, execution, lifecycle, and resources.
2. Which of the sixteen interface boundaries Miadi should implement or revise.
3. How narrative goals, evaluation, memory, and termination remain auditable.
4. Where human authority, delivery guarantees, and security must be added by
   Miadi rather than attributed to HAWK.
5. Which claims require local measurement before becoming runtime policy.

## What success makes easier downstream

- Contract changes can cite an explicit source-to-implementation crosswalk.
- Storyweaver can reuse CreAgentive patterns without conflating them with the
  generic A2A layer.
- Package consumers receive the foundation through `@miadi/foundations`.
- Future HAWK paper revisions or local validation can update a bounded packet
  instead of scattering notes across implementation files.

