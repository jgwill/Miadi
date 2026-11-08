# Relational Provenance Layer — RISE Specification

**Status:** specification only — nothing implemented (2026-09-20)
**Foundation:** `foundations/decolonization-protocol-extensions/synthesis.md` §2.2
**Consumes / extends:** `packages/ncp-story-studio` — `/schema` declared extensions, `/store` project metadata
**Inherits:** the five principles in [`../README.md`](../README.md)
**RISE:** Reverse-engineered from the packet → intent extracted → specified here → exported as an optional NCP extension.

---

## Desired Outcome Definition

**What we are creating:** a record of *permission history* beside the document's edit history — who
authorised this knowledge to exist in digital form, and through which chain of relationships that
authorisation travelled.

**How we will know it is achieved:**
- A document can name the authorising community, the person or body that gave it, and when.
- The record survives export: copying the story copies the permission it travelled under.
- A reader can tell an authorised record from an unauthorised one without asking anybody.

## What the layer expresses

Standard provenance — W3C PROV, Dublin Core — answers *who typed this*. The packet's point is that
the load-bearing question is different: **who allowed this to become a file, and through what
relationships?** Edit history and permission history are not the same record, and the studio
currently keeps only the first.

The shape, in outline (full JSON in the foundation, §2.2):

- `provenance.community_authorization` — the authorising body, the form the authorisation took,
  and when it was given
- the chain of relationships through which it travelled, rather than a flat author field
- what the authorisation does *not* extend to

## Structural Tension Dynamics

**Current reality:** a story project records `created_at`, `updated_at`, a conditional-write version,
and the agent provenance of a generated answer. All of it answers *who touched this*.

**Desired outcome:** a second, separate record answering *who permitted this*, carried in the
document rather than in a database the document can be separated from.

**Natural progression:** declare the field → carry it through import and export unchanged →
show it in the studio beside the story → never derive it, never default it.

## Technical Requirements

- A declared extension in `/schema`, additive, reported by `validateNcpDocument`.
- **Carried verbatim through `readNcp`.** The dialect reader records every adaptation it makes; an
  authorisation record must never be one of them — if it cannot be carried faithfully, that is a
  read note and a refusal, not a silent normalisation.
- Preserved by the JSON store's export path (the document is already a plain NCP file) and by the
  Neon provider's `document` column.
- Never auto-populated. An empty authorisation is honest; an invented one is the failure this
  whole layer exists to prevent.

## Decisions this spec does not make

- **What constitutes authorisation** for any given community.
- **Whether an unauthorised story may be stored at all**, or only flagged. My reading is that the
  protocol expresses and the community decides — but a studio is not neutral about what it hosts,
  and that is a conversation, not a schema field.
- **Whether authorisation can be revoked after sharing**, which the packet argues it must be able
  to be. Revocation needs a mechanism that a copied file cannot have; see
  [`../semantic-access-control/SPEC.md`](../semantic-access-control/SPEC.md).

## Quality Criteria

- ✅ Permission history is a separate record from edit history
- ✅ Carried verbatim, never derived, never defaulted
- ✅ Survives export and re-import
- ✅ An absent record reads as absent, not as permitted
