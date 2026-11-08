# Transmission Conditions Layer — RISE Specification

**Status:** specification only — nothing implemented (2026-09-20)
**Foundation:** `foundations/decolonization-protocol-extensions/synthesis.md` §2.1
**Also grounded by:** `foundations/oral-tradition-storywork/synthesis.md` (transmission as protocol)
**Consumes / extends:** `packages/ncp-story-studio` — `/schema` declared extensions, `/agents` L4 gate
**Inherits:** the five principles in [`../README.md`](../README.md)
**RISE:** Reverse-engineered from the packet → intent extracted → specified here → exported as an optional NCP extension.

---

## Desired Outcome Definition

**What we are creating:** a place in an NCP document where a story can say *who may tell it, who
may listen, when, and in what form* — without the protocol deciding any of those answers.

**How we will know it is achieved:**
- A document can carry teller requirements and receiver requirements, each naming what would
  satisfy it and who can verify that.
- A consumer that ignores the field still reads the story correctly (the extension is additive).
- A consumer that honours it can explain, in words, why it declined to render something.

## What the layer expresses

Every oral tradition is already a transmission protocol. Speech act theory names the same thing as
*felicity conditions*: the conditions under which an utterance succeeds as an act rather than as a
sentence. A story told by the wrong person, in the wrong season, without the right preparation has
not been transmitted — it has been violated.

The packet's shape, in outline (full JSON in the foundation, §2.1):

- `transmission.teller_requirements[]` — `type` (authorization, hereditary, …), a human-readable
  `description`, and `verifiable_by` (community_authority, genealogical_record, …)
- `transmission.receiver_requirements[]` — preparation, relationship, and the same `verifiable_by`
- form and timing constraints, where a tradition has them

## Structural Tension Dynamics

**Current reality:** an NCP document is extractable by default. Anything serializable can be sent
anywhere, and nothing in the file says it should not be.

**Desired outcome:** the file can carry its own conditions, so a system that wants to behave well
has something to read, and a system that does not is at least visibly ignoring something.

**Natural progression:** declare the field as a `/schema` extension → report its presence in
validation → let the agent layer's L4 gate consult it → surface it in the studio beside the story.

## Technical Requirements

- A declared extension in `/schema` (the pattern already exists: `DECLARED_EXTENSIONS`,
  reported by `validateNcpDocument` as `extensions_used`), never a required field.
- Validation that checks *shape*, never *satisfaction*: whether a requirement names a type,
  a description and a verifier — not whether the condition is met. Satisfaction is not ours to judge.
- A refusal path in `/agents`: the L4 protocol layer in
  `rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md` is already specified as a
  hard gate able to decline and record the refusal. This layer gives it something to read.

## Decisions this spec does not make

- **What any condition should be.** Communities state their own.
- **Who counts as a community authority**, or what evidence satisfies `verifiable_by`.
- **Whether a studio may ever override a declined render.** My reading is no, and that it should
  not be expressible in configuration — but that is a decision for the people holding the
  relationships, not for this file.

## Quality Criteria

- ✅ Additive — every existing document stays valid
- ✅ Expresses conditions without enforcing them
- ✅ A refusal can be explained in words, and is recorded
- ✅ Harder, not easier, to lift the story out of its context
- ✅ Able to say that something cannot be represented here at all
