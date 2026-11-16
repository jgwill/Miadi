# Phenomenology of Intentionality, for teaching `miaco decompose run` — foundations packet

**Date:** 2026-11-16 · **Method:** deep-research-foundations. Carried from the Episode 44 field file and chapter script, every source re-opened online on 2026-11-16 by a research agent of the Mia seat on Episode 44 (Opus 5.5) · **Status:** initial · **Address:** `miadi-foundation://miaco-teaching-phenomenology-of-intentionality`
**Grounds:** Episode 44 (miadi-chronicle://44), Chapter 4 "Aimed at something", and the command that chapter teaches, `miaco decompose run`
**Family:** the Episode 44 teaching family, packet 3 of 5: [pragmatics](../miaco-teaching-pragmatics-and-implicature/) → [speech acts](../miaco-teaching-speech-act-theory/) → phenomenology of intentionality → [hermeneutics](../miaco-teaching-hermeneutics/) → [theory of mind](../miaco-teaching-theory-of-mind/)
**Carried from:** `miadi-chronicle://44/foundations/miaco-decompose/phenomenology.md`, `chapter-04-aimed-at-something-script.md` in the same vessel, and rows V1, V2, V3, V4 and V6 of the episode's `source-ledger.yaml`
**Asked for by:** Guillaume, voice take 261116132656
**Verification:** live-web-verified at reference-work level. 5 sources, all Stanford Encyclopedia of Philosophy entries, 5 verified on 2026-11-16. No primary text (Brentano, Husserl) has been opened by any pass (`source-ledger.yaml`)
**Command surface:** `miaco` 0.20.14, measured 2026-11-16 (`miaco schema parts`, `miaco decompose run --help`)

Claim marks, as in the episode: ✅ scholarship with a verified ledger row · 🔶 analogy on a verified command surface · 🔶 PROPOSAL not implemented · ⟂ contrast, where the analogy fails on purpose.

## Context layer

**Terms.** *Intentionality* is aboutness: a mental state is of or about something. It does not mean having an intention or a goal. *Noesis* is the act of consciousness, *noema* what the act is about as it is meant. *Retention* is the just-past held as past within the present moment, *protention* the anticipation of what comes next. *Prereflective self-consciousness* is awareness of one's own experience that is not a second act watching the first. The *epoché* suspends an attitude toward the world.

**Where this teaching begins and ends.**

- **Begins** with the third point on Mietta's board, where she taps the word *intentionality* and underlines it twice. The question: what does it mean for a mental state to be aimed at something?
- **In scope:** intentionality as aboutness and its separation from ordinary intention; directedness of experience and the first-person method; noesis and noema with the two readings of the noema; temporal constitution (primal impression, retention, protention); prereflective self-consciousness; the epoché.
- **Out of scope:** intention in the goal sense, which belongs to [`miaco-teaching-theory-of-mind`](../miaco-teaching-theory-of-mind/) through Bratman and BDI; "second-order intentionality", named in the filmed clip, which is grounded nowhere in this family (see Gaps); phenomenology after Husserl (Heidegger, Merleau-Ponty); the science of consciousness.
- **Ends** where Chapter 4 hands over: "Aiming is one act. Understanding needs the reading to come back around to the whole." The next packet is [`miaco-teaching-hermeneutics`](../miaco-teaching-hermeneutics/).

**Crosswalk.** The 2026-09-04 adversarial pass (`~/Documents/Twine/Mietta-miaco/preparation/03-adversarial-revision.md`, cited by the episode) ruled four software-to-phenomenology mappings to be category errors. This packet keeps those rulings as ⟂ rows.

## Intent understanding

**Current reality.** Chapter 4 is filmed. The clip ends by listing applications ("intentional state graphs, recursive self-model layers, and temporal horizon buffers for reflective agents") that the chapter script classes as proposals. The episode title's word *intention* slides toward the goal sense, which this field does not mean.

**Desired outcome.** A packet that a person teaching Chapter 4, or an agent revising it, opens and finds: what *intentionality* means here and what it does not, the concepts with checked sources, the analogies that hold, the four that fail, and how the field serves RISE.

**Decisions this packet supports.** Which phenomenology claims Chapter 4 may state. How a RISE document uses the words *intent* and *intentionality*.

## Core concepts

- **Intentionality.** "the power of minds and mental states to be about, to represent, or to stand for, things, properties and states of affairs." Brentano introduced the idea into modern philosophy, and the entry separates it from ordinary intention. ✅ (V1)
- **Directedness and method.** Phenomenology studies experience from the first-person point of view. Intentionality is "the directedness of experience toward things in the world". ✅ (V6)
- **Noesis and noema, two readings.** The *Fregean* reading, "originally proposed by Føllesdal (1969)" and developed by Smith and McIntyre, treats the noema as that by which an act is directed at its object. "An alternative interpretation has been offered by Sokolowski and Drummond", on which we stay concerned with worldly objects after the reduction. ✅ (V2)
- **Temporal constitution.** Retentions are "primary memories" that differ from ordinary memory, and a primal impression survives as a retention that "presents it as past". Protentions can consist of "nothing more than an openness to the future". ✅ (V4)
- **Prereflective self-consciousness** is "an implicit and first-order awareness", "an intrinsic feature of the primary experience", not higher-order monitoring. ✅ (V3) The entry's authors hold this view, and higher-order theorists dispute it.
- **The epoché** "is by no means a suspension of the being of the world". It suspends an attitude, not the world. ✅ (V2)

## Bridge to `miaco decompose run`

| field concept | command surface (0.20.14) | mark | note |
|---|---|---|---|
| directedness | `primary` (`action`, `target`); each `secondary` has its own `target` | 🔶 | every decomposition is aimed at something; a data structure with a target field is not a mind directed at an object |
| noesis and noema | the run that decomposes, and the entry it leaves in `.pde/` | 🔶 | holds under neither reading of the noema completely; say which reading is meant |
| retention | `--parent`, `--parent-path`, `--session-id` | ⟂ | stored history can be reopened by anyone; retention is the just-past inside the present |
| protention | planned items in `actionStack` | ⟂ | a plan has content; protention may be only openness |
| intentional state graph, self-model layers, horizon buffers | none | 🔶 PROPOSAL | the June survey's illustrative designs; not implemented |
| prereflective awareness | none | ⟂ | a process that writes no log is a process with no log (2026-09-04 review, F2) |
| reflection | a second pass over a PDE | ⟂ | a loop, not a first-person act; metacognition is a separate field (theory-of-mind packet) |

## Where the comparison stops

- Stored history is not retention, and planned work is not protention. ⟂
- The clip's applications are proposals. `miaco` does not implement them. 🔶 PROPOSAL
- A second pass over a file is not reflection, and silence is not prereflective awareness. ⟂

## Must not claim

That the tree of intents is an intentional state, or that the command is aware of what it decomposes. Also not: *intentionality* used to mean having a goal.

## How this field serves RISE

RISE is Reverse engineering, Intent, Specifications, Exportation (`/etc/claude-code/llms-rise-framework.txt`, v1.3.0).

| RISE phase | what phenomenology of intentionality gives it | mark |
|---|---|---|
| **Reverse engineering** | RISE's "Black Box" principle has a spec focus "on *what* the system does ... rather than *how* it is currently coded". That has the shape of the epoché: an attitude is suspended (attention to how it is coded) while the thing stays ("by no means a suspension of the being of the world"). The code still exists; the spec does not describe it. | 🔶 on ✅ (V2) |
| **Intent** | The main use, as a guard on words. RISE's *intent* is intention in the goal sense: "What does this enable users to create or achieve?" Phenomenology's *intentionality* is aboutness. A RISE document should not use the second word for the first (V1). What the field does add: every intent RISE extracts is directed at an object, and naming that object (the "target") is part of extracting it. | ✅ (V1) and 🔶 |
| **Specifications** | RISE wants a spec "completely autonomous from any specific codebase", describing the system as it is meant. That resembles the noema, the object as meant, against the object. It holds under neither reading completely. | 🔶 weak |
| **Exportation** | Little. A spec's version history and the lists an episode keeps are stored records. They are not retention. | ⟂ (V4) |

Phenomenology of intentionality serves **Reverse engineering** and **Intent**, mostly by keeping two senses of one word apart.

## What this pass changed from the episode files

1. The SEP entry "Edmund Husserl" (V2) is now Dan Zahavi's, first published 2025-08-08. The noema readings and the epoché quote are still on the page. The two readings are now quoted from it with their proponents as the entry names them.
2. Authors recorded from the pages: V1 Pierre Jacob, V2 Dan Zahavi, V3 Shaun Gallagher and Dan Zahavi, V4 Barry Dainton, V6 David Woodruff Smith.
3. `miaco` moved from 0.19.0 to 0.20.14. The parts this chapter relies on are unchanged.

## Gaps

- No primary text by Brentano or Husserl has been opened. Every ✅ here is reference-work level.
- "Second-order intentionality", named in the filmed clip, is not grounded. Dennett's orders of intentionality, its nearest source, stay unverified in the theory-of-mind packet (B-T3b).
- The noesis–noema analogy needs a reading chosen before it is taught.
