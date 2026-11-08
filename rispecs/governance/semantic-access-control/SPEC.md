# Semantic Access Control Layer — RISE Specification

**Status:** specification only — nothing implemented (2026-09-20)
**Foundation:** `foundations/decolonization-protocol-extensions/synthesis.md` §2.5, and §4 (anti-extraction safeguards)
**Consumes / extends:** `packages/ncp-story-studio` — `/schema`, `/store`, `/agents`
**Inherits:** the five principles in [`../README.md`](../README.md)
**RISE:** Reverse-engineered from the packet → intent extracted → specified here → exported as an optional NCP extension.

---

## Desired Outcome Definition

**What we are creating:** a declaration of what *kind* of knowledge a narrative is, so that any
system holding it knows how to hold it — distinct from any access-control list about who may open
a file.

**How we will know it is achieved:**
- A document can say that part of it is freely shareable, part conditional, and part inseparable
  from its context of enactment.
- A document can carry `cannot_be_extracted` and have that mean something to every consumer that
  reads it.
- The studio can refuse to export, and say which declaration made it refuse.

## What the layer expresses

Ordinary access control is about data: may this user read this file, may this key hit this
endpoint. The packet's argument is that Indigenous knowledge systems control access at the level of
*meaning*: some knowledge is open, some is conditional, and some cannot be separated from its
enactment at all.

So this is not an ACL. It is a semantic declaration about the kind of knowledge a narrative is,
which then informs how a consuming system should behave — including the packet's most pointed
safeguard, `cannot_be_extracted`, and the right to revoke, modify or restrict *after* sharing.

## Structural Tension Dynamics

**Current reality:** the studio's gating is entirely about people and tiers — an admin writes, a
role reads, a token cookie carries it. Nothing in the *document* says anything about itself, and
export is a copy of a plain file.

**Desired outcome:** the document carries its own kind, and the surfaces that copy, export, index
or generate consult it first.

**Natural progression:** declare the field → the export path reads it → the agent layer's L4 gate
reads it → a refusal is recorded with the declaration that caused it.

## Technical Requirements

- A declared extension in `/schema` with per-section granularity, not only whole-document.
- **Export consults it.** The JSON provider's design — the document is a plain NCP file, so export
  is a copy — is exactly what makes this layer load-bearing rather than decorative.
- **`cannot_be_extracted` is honoured by refusing, not by filtering.** A redacted export is still
  an extraction.
- Revocation is expressible even though it cannot be enforced on copies already made. The packet is
  explicit that protocol support is not protocol enforcement, and this layer is where that gap is
  most visible.

## Decisions this spec does not make

- **Which knowledge is of which kind.** Not ours; never inferred, never defaulted.
- **What a studio owes a revocation it receives after copies exist.** Technically it can delete its
  own; it cannot reach the copies. What it should *promise* is a human commitment, not a field.
- **Whether an absent declaration means open.** My reading is that it must not — absence should
  read as unstated, and unstated should behave conservatively for anything that looks like
  community knowledge. That is a policy decision and belongs to the circle, not to this file.

## Quality Criteria

- ✅ About the kind of knowledge, not about which user
- ✅ Refuses rather than redacts
- ✅ Export and generation both consult it
- ✅ Says plainly where expression ends and enforcement cannot follow
- ✅ Absence never silently means permission
