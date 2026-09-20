# Linguistic Frame Layer — RISE Specification

**Status:** specification only — nothing implemented (2026-09-20)
**Foundation:** `foundations/decolonization-protocol-extensions/synthesis.md` §2.3
**Also grounded by:** `foundations/linguistic-relativity-indigenous-epistemology/linguistic-relativity.md`
**Consumes / extends:** `packages/ncp-story-studio` — `/schema`, `/terminology`
**Inherits:** the five principles in [`../README.md`](../README.md)
**RISE:** Reverse-engineered from the packet → intent extracted → specified here → exported as an optional NCP extension.

---

## Desired Outcome Definition

**What we are creating:** a way for a document to say which language and worldview its structure
was carved in, and what did not survive being carved that way.

**How we will know it is achieved:**
- A story can name the language it was told in, distinct from the language its metadata is in.
- A story can record that a category was applied as an approximation, and say so where it applies.
- A reader can see that the Dramatica vocabulary is *one* way of cutting narrative, not the only one.

## What the layer expresses

The NCP's categories — `perspectives`, `dynamics`, `appreciations`, and over a hundred enumerated
`narrative_function` values — are English-language concepts from Dramatica theory. They are one
linguistic community's way of carving up narrative experience, and they do not translate without
loss.

The packet's example is concrete: a story told in Diné Bizaad operates in a verb-centric grammar
where processes and relationships are primary and noun-like objects are derived. Rendering it into
a noun-centric schema of `players`, `storypoints` and `dynamics` is already a conceptual
transformation, not a translation.

This is the layer where the studio admits that, in the file, rather than in a README nobody reads.

## Structural Tension Dynamics

**Current reality:** the studio already records adaptation honestly in one direction — `readNcp`
returns a note for every change it makes, and unmappable labels land in declared `custom_*` fields
instead of being dropped. But it has no way to record that the *vocabulary itself* is a frame.

**Desired outcome:** the same honesty one level up. Not "this label did not map" but "this whole
category system is an approximation of what this story is."

**Natural progression:** declare the field → let a story name its language and its frame → show it
in the studio beside the terminology → let the terminology room say whose vocabulary it is.

## Technical Requirements

- A declared extension in `/schema`: the story's language, the frame its structure was expressed
  in, and per-element notes where a category was applied approximately.
- `/terminology` states its own provenance — the vocabulary served is Dramatica's, curated by The
  Dramatica Co., not a neutral description of narrative. It already carries source metadata; this
  makes the claim explicit rather than implied.
- No automatic translation. A frame declaration is authored, never inferred from content.

## Decisions this spec does not make

- **Which languages or frames are legitimate.** All of them; the protocol does not rank.
- **Whether the studio should offer a non-Dramatica vocabulary at all.** That is a much larger
  question than a metadata field, and the packet is explicit that adding a field is not the same
  as doing the work.
- **How an approximation note is worded.** That belongs to whoever is doing the approximating.

## Quality Criteria

- ✅ Names the frame without ranking frames
- ✅ Authored, never inferred
- ✅ Sits beside the existing read-note honesty rather than duplicating it
- ✅ Makes the terminology's own provenance visible
