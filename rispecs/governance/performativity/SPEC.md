# Performativity Layer — RISE Specification

**Status:** specification only — nothing implemented (2026-09-20)
**Foundation:** `foundations/decolonization-protocol-extensions/synthesis.md` §2.4
**Also grounded by:** `foundations/oral-tradition-storywork/synthesis.md` (Bauman, Hymes)
**Consumes / extends:** `packages/ncp-story-studio` — `/schema`, `/agents`
**Inherits:** the five principles in [`../README.md`](../README.md)
**RISE:** Reverse-engineered from the packet → intent extracted → specified here → exported as an optional NCP extension.

---

## Desired Outcome Definition

**What we are creating:** a way for a story to say that it exists only in enactment — that what is
in the file is a pointer to knowledge, not the knowledge.

**How we will know it is achieved:**
- A document can state that its content is a record of a performance rather than the thing itself.
- A generation layer asked to "continue" such a story can decline, and say why.
- The claim survives export, because it is the most important sentence in the file.

## What the layer expresses

Some knowledge exists only in enactment. A ceremony is not a text that gets performed; the
performance *is* the knowledge. Bauman's performance theory holds that performed narrative is not
recitation of a pre-existing text but an emergent event whose meaning arises between performer,
audience and context; Hymes's "breakthrough into performance" names the moment ordinary speech
becomes a heightened event carrying social and spiritual authority.

The NCP models narrative as content representable independently of its delivery. For many
traditions that is simply false, and the packet's word for separating content from performance is
not *simplification* — it is *destruction*.

This layer is the protocol's way of saying: what you are holding is not it.

## Structural Tension Dynamics

**Current reality:** the studio treats every document as a complete representation. Nothing can
say "this is a shadow of something that only happens live", and the agent layer will happily
generate more of anything it is given.

**Desired outcome:** a story can declare its own insufficiency, and the parts of the system that
generate or export consult that declaration before acting.

**Natural progression:** declare the field → the L4 gate reads it → the studio shows it prominently
rather than as metadata → export carries it first, not last.

## Technical Requirements

- A declared extension in `/schema` naming the performance requirements and what the record omits.
- **A hard stop in `/agents`.** The L4 protocol layer already specified in
  `rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md` must consult it and be able
  to short-circuit to a recorded refusal *before* generation, not filter output after.
- Displayed as a statement about the document, not a badge. A field that reads as decoration has
  failed at exactly the thing it exists for.

## Decisions this spec does not make

- **Which stories are performative.** Only the tradition holding them can say.
- **Whether a performative story should be storable in a web studio at all.** The honest answer may
  be no for some, and a schema field cannot make that acceptable. That is a conversation with the
  people whose knowledge it is, not a configuration option.
- **What an acceptable substitute rendering is**, if any.

## Quality Criteria

- ✅ The protocol can say "this is not the knowledge"
- ✅ Generation declines before it generates, and records the refusal
- ✅ The claim is prominent, not metadata
- ✅ No automatic downgrade to a "text version"
