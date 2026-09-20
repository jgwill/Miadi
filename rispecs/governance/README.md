# Governance — RISE specification set

**Status:** specification only. Nothing here is implemented, deliberately (2026-09-20)
**Foundation:** [`foundations/decolonization-protocol-extensions/`](../../foundations/decolonization-protocol-extensions/),
with [`oral-tradition-storywork/`](../../foundations/oral-tradition-storywork/) and
[`linguistic-relativity-indigenous-epistemology/`](../../foundations/linguistic-relativity-indigenous-epistemology/)
**Consumes / extends:** `packages/ncp-story-studio` — `/schema` (declared extensions), `/agents` (the refusal gate)
**Phase:** 3 of [`packages/ncp-story-studio/PHASES.md`](../../packages/ncp-story-studio/PHASES.md)

---

## What this set is for

The Narrative Context Protocol models what a story *contains*. It does not model the conditions
under which a story may *travel*. Five layers were proposed to close that — each one a way of
saying, inside the document, that conditions exist.

| layer | says | spec |
|---|---|---|
| Transmission conditions | who may tell, who may listen, when, and in what form | [`transmission-conditions/`](./transmission-conditions/) |
| Relational provenance | who authorised this knowledge to exist in digital form, and through which relationships | [`relational-provenance/`](./relational-provenance/) |
| Linguistic frame | which language and worldview this structure was carved in, and what did not survive translation | [`linguistic-frame/`](./linguistic-frame/) |
| Performativity | that some knowledge exists only in enactment, and a text of it is not it | [`performativity/`](./performativity/) |
| Semantic access control | what *kind* of knowledge this is, so a consumer knows how to hold it | [`semantic-access-control/`](./semantic-access-control/) |

## The five principles every layer inherits

Carried verbatim from the packet's own design principles. A spec in this folder that violates one
of these is wrong, not innovative.

1. **Expression, not enforcement.** The protocol is capable of *expressing* that conditions exist;
   it is not responsible for *enforcing* them. Enforcement is a community function.
2. **Optional, not required.** Every extension is additive. Existing NCP documents stay valid, and
   no existing consumer breaks.
3. **Community sovereignty.** The extensions make space for communities to state their own
   conditions. The protocol does not decide what those conditions should be.
4. **Anti-extraction by design.** An extension should make it *harder*, not easier, to take
   knowledge out of its governing context.
5. **Humility of representation.** Some knowledge cannot be represented in JSON, and the protocol
   should be able to say so.

## Why the specs exist before any code

Two reasons, and both are in the packet.

The first is that a governance field added early and used carelessly is worse than no field: it
becomes decorative, and decorative consent is what the packet calls performative decolonization.
The layers are written down now so the shape is settled and argued over before anything depends
on it.

The second is that the studio only needs one of these to function today — the refusal gate the
Wampum perspective layer already specifies (`rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md`,
L4). The rest wait until a phase proves it needs them.

## Where the ground came from

These layers are proposed in research carried into this repo on 2026-09-20 from
`avadisabelle/holisticagnostic-narrative-context-protocol` at commit `0ce09365`, on the branch
`copilot/linguistic-relativity-analysis` — **not** on that repo's default branch, which has never
held this text. Each packet carries a `carried-from.yaml` recording that, so a later reader can
tell a deliberate update from a silent drift. Re-check the branch before treating any of it as
upstream-canonical.

## What none of these specs decide

Every spec in this folder ends with a *Decisions this spec does not make* section. Those are for
the people who hold the relationships, not for the people who hold the repository. A schema can
record that a condition exists; it cannot decide whose consent satisfies it.
