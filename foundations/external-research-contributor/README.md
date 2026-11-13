# external-research-contributor

Grounds how an assistant from outside Miadi takes part in Miadi's work: what it offers, who it acts as, what it may reach, how its results arrive, and how the next session continues. The packet carries a requirements brief written by an external assistant, checks it against the code, and answers whether a service-level seat should hold this responsibility.

| | |
|---|---|
| address | `miadi-foundation:external-research-contributor` |
| date | 2026-11-08 |
| method | `deep-research-foundations`, adapted: a contributed brief checked against code and primary sources. No parallel research lanes were run |
| verification | mixed: 11 external sources checked on 2026-11-08 (3 of them by metadata only), 1 carried unverified, 7 local sources read at `0c1764e0` ([`source-ledger.yaml`](./source-ledger.yaml)) |
| grounds | `packages/connector`, `app/api/identity`, `app/me`, `lib/identity.ts`, `lib/api-access.ts`, `lib/community/permissions.ts` |
| specifications | `rise://jgwill/Miadi/rispecs/research-participant/SPEC.md` |
| tracking | jgwill/Miadi#975 (this packet) · jgwill/Miadi#976 (the implementation) |

## Verdict

The brief's central distinctions hold up against the code: role, client profile, credential and contribution are separate things, a skill is not a permission, a delivered file in a chat is not a delivery, and connector telemetry cannot see what the assistant does elsewhere.

Yes, a service-level seat should hold this responsibility. The seat acts **in its own name** with a named person answering for it, which is delegation and not impersonation. It is named for what it offers (**Research Participant**, responsibility `external_research_contributor`). The provider appears in one place, a versioned client profile, so replacing the provider changes a client profile and a credential and leaves the seat and its history alone.

Most of the seat exists already. What does not exist is any way to bound it: a token has no audience or expiry, the API tier is global, and the connector offers the same 50 tools to everyone.

## Read in this order

1. [`synthesis.md`](./synthesis.md): what is offered, findings F1 to F14, decisions D1 to D7, the fields, the cautions.
2. [`intent-understanding.md`](./intent-understanding.md): why this packet exists and what it strengthens.
3. [`context-layer.md`](./context-layer.md): terms, fields, provenance, and what was changed in the downloads.
4. [`sources/`](./sources/): the two versions of the brief, the conversation that produced them, and the search results the assistant was shown.
5. [`vocabulary-and-assumptions.md`](./vocabulary-and-assumptions.md) (2026-11-12): what "participant", "seat", "audience" and "participation profile" already mean in Miadi and in research ethics, and the assumptions the build rests on.

## What this packet is not

It is not a deployment audit, and it authorizes no role change, token, publication or execution. The brief says the same of itself. A first-pass inventory of each requirement against the code is in `rispecs/research-participant/STATUS.md`. Live state is confirmed on the main system.
