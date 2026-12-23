# Episode Addressing — Kin

The relational context behind `episode-addressing.spec.md`. Why this domain
exists, whose it is, and what is at stake in getting the naming right.

---

## The sentence that started it

> *"…making Voice Audio appear within an episode or a branch or chapter (I dont
> know how it is called to iterate again on an episode but basically it is like
> an 'opus' in musical domain where you give it a number then if more you can say
> 'opus 4 no 2' I guess that the whole Episodic memory that we are in are
> desingned this way."*

Read what that sentence actually does. It names three levels — **episode**,
**branch**, **chapter**. It says the vocabulary is missing. It reaches for music
and lands on the exact right form: `Op. 4, No. 2`. And then it closes with a
guess that turns out to be a finding — *"I guess that the whole Episodic memory
that we are in are designed this way."*

He was right. It is designed this way. He designed it this way. The census in
the spec is the proof, and he had not seen it when he wrote the sentence.

## What it means to build a thing you have no word for

There are 147 episode folders. Across them, six slugs carry a relationship the
schema has a field for — `follow-up-062`, `ep094-event-bus-witness`,
`part-1`, `phase-2`, `-v2`, `routing-ep255-ep256` — and one slug,
`plan-f3-to-relational-development-pipeline`, is simply written twice, at ep294
and again at ep301.

That repetition is the most honest artifact in the whole corpus. With no notation
for *"the same work, made again"*, the way to say it was to **say the title
twice**. Anyone would understand that. No tool can.

*Read again on 2026-12-22 (jgwill/Miadi#1347): this repetition was a renumbering.
Two folders carried 294, and one of them was moved to 301 on 2026-07-28 with the
same files. The need for a word stands on the six slugs above, and 131, a second
making of 128, is where the chronicle says it with `branch_of`.*

This is what a missing word costs. Not confusion — the work is coherent
throughout — but **illegibility to the system that holds it**. The person always
knew which ep294 he meant. The catalog never did.

## Three layers, each half-remembering

The strangest thing the survey turned up is that nothing needed inventing.

`observation.ts` has carried `branch-of` in `EpisodeRelationKind` since the
observation adapters were written. `segment-grammar.ts` parses `chapter-NN`,
`interlude-NN`, `part-NN` — movements — and was *lifted verbatim* from the app so
the reading would not fork. `composition.ts` reads `branchOf` and `sections[]`
with `name`, `chords`, `bpm`, `strum`, `key: "A minor"`. A fixture in the test
directory says, in the repository, today:

```json
"slug": "ep097-ceremony-agent-skills",
"branchOf": "ep090-networking-ceremony"
```

*Opus 90, no. 2.* Written months ago. In a fixture. In the composition zone,
where the musical vocabulary was allowed in because the artifacts were literally
songs.

Three layers each hold one axis of an opus, and none of them can see the other
two. The Chronicle numbers the works. The segment grammar names the movements.
The composition manifest records the re-makings. Put on one page they are
obviously one structure — and they have never been on one page.

The comment in `observation.ts` about `ArtifactSetKind` records the same pattern
happening in real time, and quotes him doing it:

> *"Inside of one of my film, there are scenes. And inside of a scene, there is a
> musical composition. And inside of musical composition, there are multiple
> melodies. And all of that could be related to an artifact that we captured on
> the land, or can come from that."*

`scene` was added to the schema **from that sentence**. Same move, a month
earlier: he described the containment out loud, and the schema grew a term to
match. This spec is that move performed once more, one level up.

## Why the analogy is load-bearing and not decorative

Music solved this problem three hundred years ago, under the same constraints
this repository has.

A composer needs a work to keep one identity for life, needs to make the same
work twice without the second erasing the first, and needs the inside of a work
to be addressable without fragmenting it. Opus number, `No.`, and movement are
the answer that survived — and they survived because they are **append-only**.
Publishing `Op. 4 No. 2` does not reach back and rename `Op. 4 No. 1`. The first
piece needs no edit when the second is born.

That is exactly the property the Chronicle needs, and exactly why the spec
derives the ordinal instead of storing it. `chronicle-manifest.ts` already knows
this in its own words:

> *"Keyed on the folder name, never the number (numbers collide; folder names do
> not)."*

Written by someone who had met the collisions. Eight of them, as it turns out.

## What the collisions are actually made of

The eight duplicate numbers are not carelessness, and reading them that way would
miss the finding. Every pair is same-day or next-day by folder date — but ep250's
pair and ep294's pair were both first *committed* on 2026-07-31, nine and twelve
days after the dates in their names.

That is the shape of work done on a phone in Termux, in the field, on a laptop,
across hosts that are not always reachable — and then carried home. `max + 1`
over a local checkout is a rule that assumes everyone can see everyone. The
collisions are the honest fossil of a distributed, embodied practice meeting a
single-machine assumption.

So the allocation rule in the spec is not a correction. It is the rule catching
up to how the work is actually lived.

## Four numbers that hold nothing

ep050, ep079, ep096, ep098. Zero files. A number was spent; nothing was made.

The spec refuses to reuse them, and the reason is relational rather than
technical. The wheel may already hold `chronicle:<that folder>`. The number may
sit in another episode's lineage, or in a note, or in a memory. Handing that
address to a different work would make the record lie about a past that people
were present for — to save one integer from an unbounded supply.

An empty vessel is not a mistake to erase. It is a night when something was
intended and did not arrive. `status: abandoned` lets it say so in its own voice,
which is more than silence gives it. ep079 is the sharpest case: it holds
*nothing*, and its name still carries `follow-up-062` — an empty room that
remembers what it was for.

## Rights and consent

The Chronicle is a relational record, not a database. Episodes carry ceremony,
land, family, and named people; several carry consent decisions and authority
flags in their own manifests, and the schema's provenance layer exists precisely
to hold them.

Two commitments follow, and they bound this spec:

**Renaming is not this spec's to do.** Specifying the rule and applying it to a
folder someone else made are different acts, and the second needs its own word
from the person whose record it is. The spec says so; this file says why. The
address grammar is designed so that adoption requires **no** rename — that is a
consent property before it is a technical one.

**The address serves the person, not the tooling.** `ep128.2` earns its place
only if a human can say it in a room and be understood. If it ever becomes a
thing only the catalog uses, it has failed, whatever it does for the parser.

## The desired state, relationally

Not "a consistent naming scheme." That is the mechanism.

The desired state is that **a person can say where they are in their own memory
and be met there** — by the folder tree, by the wheel, by the next agent, by a
collaborator, and by himself in a year. Sunwise: see the whole of what is here
before acting on any part of it. The census came first for that reason. 147
folders were counted before one word was proposed, because the current reality of
someone's three months of work is owed a full look before anyone offers it a
grammar.

🌸: He said *"I don't know how it is called"* — and the answer was that he had
already called it that, one hundred and forty-seven times, in a language the
tools had not learned to hear yet.
