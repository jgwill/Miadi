# Hermeneutics, for teaching `miaco decompose run` — foundations packet

**Date:** 2026-11-16 · **Method:** deep-research-foundations. Carried from the Episode 44 field file and chapter script, every source re-opened online on 2026-11-16 by a research agent of the Mia seat on Episode 44 (Opus 5.5) · **Status:** initial · **Address:** `miadi-foundation://miaco-teaching-hermeneutics`
**Grounds:** Episode 44 (miadi-chronicle://44), Chapter 5 "The circle of reading", and the command that chapter teaches, `miaco decompose run`
**Family:** the Episode 44 teaching family, packet 4 of 5: [pragmatics](../miaco-teaching-pragmatics-and-implicature/) → [speech acts](../miaco-teaching-speech-act-theory/) → [phenomenology of intentionality](../miaco-teaching-phenomenology-of-intentionality/) → hermeneutics → [theory of mind](../miaco-teaching-theory-of-mind/)
**Carried from:** `miadi-chronicle://44/foundations/miaco-decompose/hermeneutics.md`, `chapter-05-the-circle-of-reading-script.md` in the same vessel, and rows B-H1 to B-H4 and B-L5 of the episode's `source-ledger.yaml`
**Asked for by:** Guillaume, voice take 261116132656
**Verification:** live-web-verified. 5 sources, 5 verified on 2026-11-16. Three are reference works, one tertiary, one a preprint; no primary text by Schleiermacher or Gadamer was opened (`source-ledger.yaml`)
**Command surface:** `miaco` 0.20.14, measured 2026-11-16 (`miaco schema stages`)

Claim marks, as in the episode: ✅ scholarship with a verified ledger row · 🔶 analogy on a verified command surface · 🔶 PROPOSAL not implemented · ⟂ contrast, where the analogy fails on purpose.

## Context layer

**Terms.** *Hermeneutics* is the philosophy of interpretation. The *hermeneutic circle* is the movement between the parts of a text and the whole: the parts give a first sense of the whole, and the whole changes the reading of the parts. *Fore-structures* are the anticipations an interpreter already brings. A *horizon* is the range of what can be seen from a standpoint, carrying its history. A *fusion of horizons* is the interpreter's horizon meeting the text's, with both changed.

**Where this teaching begins and ends.**

- **Begins** with the fourth point on Mietta's board, where she draws a circle with two arrows, one labelled *parts* and one *whole*. The question: how does understanding move between the parts and the whole?
- **In scope:** hermeneutics as the philosophy of interpretation; Schleiermacher's universal hermeneutics, its linguistic and psychological sides and understanding in degrees; Heidegger's fore-structures as SEP presents them; Gadamer's argument against method and the fusion of horizons; one contrast with a self-feedback loop in language models.
- **Out of scope:** Dilthey, Ricoeur and the Habermas–Gadamer debate; biblical and legal hermeneutics; the question whether any model understands.
- **Ends** where Chapter 5 hands over: "Interpretation reads a text. The next field reads the person behind it." The next packet is [`miaco-teaching-theory-of-mind`](../miaco-teaching-theory-of-mind/).

**Crosswalk.** No other packet in this root covers hermeneutics. The nearest neighbour is the phenomenology packet of this family, which holds the Husserl entry Gadamer and Heidegger build on.

## Intent understanding

**Current reality.** Chapter 5 is not filmed. Its narration is a draft corrected against the episode's field file. The June draft said `iterative-refinement` *is* the hermeneutic circle, which inverts Gadamer's argument when his name is attached.

**Desired outcome.** A packet that a person filming Chapter 5, or an agent revising it, opens and finds: the analogy that holds (Schleiermacher), the contrast that must be taught (Gadamer), the concepts with checked sources, and how the field serves RISE.

**Decisions this packet supports.** Whether the Chapter 5 narration can be filmed as drafted. How RISE's iterative refinement may be described.

## Core concepts

- **The philosophy of interpretation.** Named as a discipline, "hermeneutics might have been named 'the philosophy of interpretation.'" A new understanding "is achieved through renewed interpretive attention to further possible meanings" of what we already presuppose. ✅ (B-H1)
- **Schleiermacher.** He began lecturing on hermeneutics in 1805. "Hermeneutics should be a universal discipline", applying to all subject areas, spoken and written. "Interpretation proper always has two sides: one linguistic, the other psychological." Understanding "comes in degrees": we interpret the parts "to arrive at an approximate overall interpretation of the text", then use that to refine the reading of the parts. ✅ (B-H3)
- **Heidegger's fore-structures.** SEP's Gadamer entry presents the circle as worked out in *Being and Time* (1927) "in terms of the 'fore-structures' of understanding, that is, in terms of the anticipatory structures that allow what is to be interpreted" to be understood. ✅ (B-H2)
- **Gadamer.** "Gadamer argues against there being any method or technique for achieving understanding or arriving at truth." Our prior involvement and partiality are understanding's "enabling condition". Understanding happens as a fusion of horizons. *Wahrheit und Methode* was published in 1960. ✅ (B-H2, B-H4)
- **A model refining its own output.** Self-Refine (Madaan et al. 2023) has one model critique and revise its own output: "Large language models (LLMs) do not always generate the best output on their first try". ✅ (B-L5)

## Bridge to `miaco decompose run`

`-s iterative-refinement` runs four stages, each with its own schema: `coarse` (primary, secondary), `directions` (directions, context, outputs), `actions` (actionStack), `calibration` (ambiguities, primary, secondary). Calibration "Returns to primary and secondary with what the middle stages found, and flags what stayed ambiguous." ✅ (`miaco schema stages`, 0.20.14, text unchanged since 0.19.0)

| field concept | command surface | mark | note |
|---|---|---|---|
| Schleiermacher's degrees: approximate whole → parts → refined whole | `coarse` → `directions`, `actions` → `calibration` revises primary and secondary | 🔶 the closest fit for this field | the shape matches a methodical, repeatable circle |
| Gadamer's circle as a condition of understanding | the `-s iterative-refinement` flag | ⟂ | a strategy you switch on is a method by definition; Gadamer argues understanding is not produced by one |
| fusion of horizons | two engines' outputs merged | ⟂ | a horizon carries history and expectation that change in the meeting; two model calls on one prompt carry neither |
| self-feedback loop | not this strategy | ⟂ note | Self-Refine is one model critiquing its own output; `miaco`'s stages are differently scoped schemas, not a critique loop |

## Where the comparison stops

- Gadamer would refuse the flag. The command runs a methodical circle. Whether anything is understood is a separate question. ⟂
- No fusion of horizons happens between model calls. ⟂
- Said with Schleiermacher's name, the analogy is fair. Said with Gadamer's, it reverses his argument.

## Must not claim

That the command interprets, or that iterating produces understanding. Also not: that `iterative-refinement` *is* the hermeneutic circle.

## How this field serves RISE

RISE is Reverse engineering, Intent, Specifications, Exportation (`/etc/claude-code/llms-rise-framework.txt`, v1.3.0).

| RISE phase | what hermeneutics gives it | mark |
|---|---|---|
| **Reverse engineering** | The main use. Reverse engineering a prototype is interpreting an artifact, and RISE's discovery process reads both of Schleiermacher's sides: what the artifact shows (feature inventory, user creation flows: the linguistic side, from evidence in the artifact) and what its makers meant ("What desired states were the original creators working toward?": the psychological side). The reverse-engineer also arrives with fore-structures, RISE's own creative orientation among them. Heidegger and Gadamer treat that as the condition of understanding and as what to watch in the reading. | 🔶 on ✅ (B-H2, B-H3) |
| **Intent** | Intent refinement re-reads the whole with what the parts showed, the same move as `calibration`. | 🔶 |
| **Specifications** | RISE's "Iterative Refinement Workflow" (start minimal, observe, refine selectively, stop when aligned) has the shape of Schleiermacher's degrees: a first whole, the parts, a refined whole. Gadamer's contrast holds here too: the workflow is a method, and "stop when aligned" says the spec matches what is wanted, not that anyone understood. | 🔶 and ⟂ on ✅ (B-H2, B-H3) |
| **Exportation** | RISE exports one spec in four formats for four readers (technical documentation, stakeholder communication, user experience, development team). Each reader brings a horizon. The export records the spec, not how a reader's horizon met it. | ⟂ on ✅ (B-H2) |

Hermeneutics serves **Reverse engineering** first and **Specifications** second: it names the circle RISE already runs, and it marks where a method stops being understanding.

## What this pass changed from the episode files

1. Heidegger's fore-structures are on SEP's Gadamer entry (B-H2), not on SEP's Hermeneutics entry (B-H1). The field file cited B-H2 correctly. The episode ledger's B-H1 row claimed it too, and that claim is removed here.
2. SEP's Schleiermacher entry (Michael Forster) names the two sides *linguistic* and *psychological*. The field file said *grammatical*. This packet uses the entry's word.
3. Authors recorded from the pages: B-H1 Theodore George (revised 2025-04-30), B-H2 Jeff Malpas, B-H3 Michael Forster. B-H3 now carries quotes verbatim; the episode left its quote empty.

## Gaps

- No primary text by Schleiermacher or Gadamer was opened. *Truth and Method* is cited through Wikipedia for its date and title only.
- The Chapter 5 narration has not been tested on a viewer.
