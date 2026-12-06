# Shorts registration — stub specification

**Status: STUB.** This specification is a workplace, not a design. Its sections are
named and held open; a design session, briefed separately and authorised by
Guillaume, fills them. Nothing in this file is implemented, and nothing here is a
ruling except where a section says so explicitly.

Opened 2026-12-05 by Iggy, at Guillaume's direction in the
« Factory — Shorts registration capability » work, after his ruling the same day
that this specification's home is **jgwill/Miadi** — the registry's home — and
not miadisabelle/mightyeagle. The number this pull request receives is whatever
this repository gives it; no number was promised.

## Intention

The factory registers a screenwalk end to end today: its own registry, an entry
door, a steward guard, read-back proof. It cannot register a **Short** — a short
video made from a walk, published on YouTube, that must stay tied to the walk it
came from. This specification is where the Shorts-registration capability is
designed: a Short as a record of its own, registered with its segment, its
title, its transcription, its YouTube identity, its kind, and a durable relation
back to its origin walk, so that a reader can navigate Short → walk and walk →
its Shorts, and Shorts can be assembled on demand.

## What this is not

- **Not covered by miadisabelle/mightyeagle PR 45.** PR 45 is « rispec delivery
  01 », Jerry's R2 delivery mechanism told back as a specification — a different
  repository and a different layer (storage/delivery, not registry). If Short
  media files ever need a delivery mechanism, that is a later question, after
  PR 45's own held decisions are settled by their owners.
- **Not an Episode 257 entry, and never a route into one.** No relation from a
  Short to Episode 257 exists in this design, ever: Episode 257 receives only a
  walk's SharedSpark possibilities. A Short may be cited as evidence inside a
  walk's possibility; it never becomes a 257 entry, and the registration door
  specified here refuses that relation.
- **Not built on the unmerged registry refactor.** The #1112 registry
  specification (`rispecs/screenwalk-registry/`, on branch
  `docs/screenwalk-registry-root-261127`, not merged) is a relative to
  reconcile with, section by section. This specification builds on the registry
  **as it runs today** and names what changes if the #1112 work later lands.

## Stub sections

Each section is a stub: its question, its grounding, and what the design session
must settle. Section numbers are this file's own.

### S1 — The Short record's shape *(stub)*

A Short's record lives in the registry as a record of its own and reaches its
origin walk, and episodes, only by typed relations — the registry's own
founding rule, one level down. Identity is two-part, mirroring the walks:
a canonical ID built from the Short's YouTube video ID (`miadi-short:<id>`),
with the walk-local ordinal (`<walk-stamp>-S<n>`) as its human handle. The URL
is derived from the video ID, never stored as a separate fact. A withdrawn
Short's record is tombstoned, never deleted. A record is promoted to its
canonical ID at publication, not at draft. *Held as decision H1.*

The proposed entity diagram for this stub is `shorts-registration.erdf.json`,
beside this file: an ERDF drawing of the record, its transcription slice, and
its relations, marked proposed draft in its own description. It is drawable
and openable in the loom (the Stateloom designer, `?doc=`), so the shape can
be discussed on the drawing itself; it is held under the same held decisions
H1–H3, and settles none of them.

### S2 — The fields *(stub)*

The design session settles the field list against the data-model design; the
stub names what every record must be able to carry:

- **Identity and origin:** canonical ID, YouTube video ID, origin walk
  (exactly one), segment start/end within the walk, and `segment_basis`
  (`footage` for an extracted Short, `voice` for a generated one, whose
  picture is new and only the voice is the walk's).
- **Title and duration:** as published on YouTube, read back — never as
  authored in a draft, and never a placeholder value.
- **Transcription:** the segment's words in full on the record, as a slice
  with its provenance and a pointer to the walk transcript it was cut from;
  the walk's transcript stays the authority.
- **Kind and generation:** `kind` (`extracted` | `generated`); for a generated
  Short, its style (Cinematic / Vintage / Anime / Digital as observed in
  Studio), a description of the generated picture, and the public AI label
  (« Made with AI ») read back from the public page — for extracted Shorts,
  the label's verified absence is recorded, which is what makes the field
  trustworthy.
- **Publication facts:** visibility, publication date, and the audience
  setting (made-for-kids, comments enabled) as verified facts with their
  verification time. *The audience field is held as decision H2.*
- **Provenance:** registrar, registration time, revision; corrections are new
  revisions, never silent edits. A script reference where a proposed script
  preceded creation, and the suggestion source where one is known; their
  absence is a recorded fact, not a gap.

### S3 — The Short ↔ walk relation, both directions *(stub)*

A typed, directional relation stored on the Short record — `extracted-from` or
`generated-from`, by segment basis — with the back-link rendered on the walk's
record at read time, following the durable both-directions pattern the
connector work (jgwill/Miadi#1180, @miadi/connector 0.1.44) proved between the
registry and reviews. Navigation: Short → walk in one hop, landing in the walk
at the segment's start; walk → its Shorts, ordered by segment start. A Short
never duplicates or inherits the walk's episode relations; navigation Short →
episode goes through the walk record. Whether Episode 120 (the editing home)
takes an episode-side relation to the Shorts assembled into it is settled in
this section, not assumed. **No Short → Episode 257 relation, ever** (see
« What this is not »).

### S4 — The states ladder *(stub)*

One status field carries the Blue cycle's ladder end to end:

```
imagined → script-proposed → approved → created → online → registered → indexed
```

with `withdrawn` as a tombstone reachable from `online` / `registered`. A Short
never climbs a rung without the consent the rung requires — `approved` records
Guillaume's word for that walk, on the record — and a record whose publication
facts are not verified by read-back is **not** registered: registration is its
own step, after the Short is online and verified, never inside, before, or
instead of verification. `indexed` is a checked state, not a synonym for
registered: findable by walk, by day, and by episode, assemblable into an
ordered sequence, with the day's counts reconciled and every gap naming the
Shorts in it.

### S5 — The registration door *(stub)*

The door extends the proven walk entry-door pattern
(`rispecs/screenwalk-entry-door/`, jgwill/Miadi#1102) rather than inventing a
new one: whole record in one entry, a check that writes nothing, field-by-field
validation with the whole record refused on any failure and every failing path
named, duplicates refused by the Short's canonical YouTube identity, amendments
as logged revisions, and the same steward guard as the walk door — no new
permission work is on the critical path. The Short record carries its own
schema name/version; the walk registration schema is untouched. Acceptance is
the entry door's own proof form: create a test Short record, read it back
exact, amend it, remove it, and prove the existing walk registrations
unchanged.

### S6 — The connector surface *(stub)*

A new @miadi/connector version after 0.1.44 exposes Short lookup — by origin
walk, by Short YouTube identity — so tooling can read the Shorts inventory
without re-entering information. An automatic registration trigger at the
registration step is designed for, not built, in the first version:
registration stays an explicit act. The pending joint retest of the #1180
connector work (T1–T7) runs before or alongside this surface, so the path is
jointly proven before Shorts are layered on it.

### S7 — The pilot: the four Shorts of walk 2612040600 *(stub)*

The first real data, and the end-to-end proof on real records. Origin walk
2612040600 « Naming the Interlocutrice » (YouTube `yKL9ZUISccE`, registered in
the factory registry), and its four Shorts, all verified Public and playable on
2026-12-05:

| Handle | YouTube ID | Kind | Segment in walk | Duration (verified) |
|---|---|---|---|---|
| 2612040600-S1 | `dL4SFhhxSo0` | extracted | 1:28–1:55 | 0:27 |
| 2612040600-S2 | `j06uC7evrvE` | extracted | 16:16–16:43 | 0:28 |
| 2612040600-S3 | `CXgIzbtRjVo` | extracted | 46:13–46:46 | 0:34 |
| 2612040600-S4 | `HKPZXnxL1rI` | generated (Cinematic; « Made with AI ») | 13:15–14:05 (source voice) | 0:51 |

Before the pilot registrations: the four segment transcriptions drawn from the
walk's transcript, and the AI-label read-backs still owed on S1–S3. Each pilot
record is read back at the source and compared field by field before the pilot
is reported landed. The audience setting on all four (Studio's « Made for
Kids » default, left unchanged at creation) is recorded as-is; correcting it is
Guillaume's decision, held outside this specification.

### S8 — Navigation and assembly surface *(stub)*

A read surface where Shorts are listed by walk and assembled on demand, and
the day index is generated from the registered records — never hand-typed from
a day sheet. Only after this surface lands does the hand-assembled end-of-day
page retire.

## Held decisions

These are **held**, not decided. The recommendations below are **Iggy's
recommendations**, recorded as recommendations; Guillaume has not ruled on
them. His one ruling so far is this specification's home (jgwill/Miadi,
2026-12-05), recorded in `STATUS.md`.

- **H1 — Record shape.** A Short as its own registry record, reaching its
  walk by relation *(Iggy recommends)* — against: Shorts as a list inside the
  walk's record (cheaper, but couples two lifecycles and makes navigation a
  field, not a relation); or a separate Shorts registry apart from the walk
  registry (a second door to guard and a second place to audit).
- **H2 — The audience field.** The audience setting as a required, structured
  field on the record, recorded as verified fact *(Iggy recommends)* — so the
  door can require it and a search can find every Short still carrying an
  unchosen default — against: an optional note (recorded only when someone
  remembers); or no audience field at all.
- **H3 — Scope of the first version.** Extracted and generated Shorts in one
  schema from the start, with style and AI-label fields for the generated
  kind *(Iggy recommends)* — the pilot set already contains both kinds —
  against: extracted Shorts first, generated later (the pilot's fourth Short
  waits, and the schema reopens almost immediately); or generated Shorts in
  their own registry branch.

## Quality criteria for the design that fills this stub

- Nothing is written by a check; every refusal names each failing field.
- Every publication fact on a record carries its read-back source and time;
  intended or draft values are refused.
- A Short's record is never reported registered before it has been read back
  at the source, field by field.
- The Short → Episode 257 refusal is a validation rule at the door, not a
  convention in a document.
