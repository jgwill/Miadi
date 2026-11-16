# Theory of Mind, for teaching `miaco decompose run` — foundations packet

**Date:** 2026-11-16 · **Method:** deep-research-foundations. Carried from the Episode 44 field file and chapter script, every source re-opened online on 2026-11-16 by a research agent of the Mia seat on Episode 44 (Opus 5.5) · **Status:** initial · **Address:** `miadi-foundation://miaco-teaching-theory-of-mind`
**Grounds:** Episode 44 (miadi-chronicle://44), Chapter 6 "Other minds", and the command that chapter teaches, `miaco decompose run`
**Family:** the Episode 44 teaching family, packet 5 of 5: [pragmatics](../miaco-teaching-pragmatics-and-implicature/) → [speech acts](../miaco-teaching-speech-act-theory/) → [phenomenology of intentionality](../miaco-teaching-phenomenology-of-intentionality/) → [hermeneutics](../miaco-teaching-hermeneutics/) → theory of mind
**Carried from:** `miadi-chronicle://44/foundations/miaco-decompose/theory-of-mind.md`, `chapter-06-other-minds-script.md` in the same vessel, and rows V5, B-T1 to B-T6, B-M1, B-M2, B-L1 to B-L4, B-L6 and B-L7 of the episode's `source-ledger.yaml` (V5 and B-T6 are one page and one row here)
**Asked for by:** Guillaume, voice take 261116132656
**Verification:** mixed. 15 sources, 14 verified on 2026-11-16, 1 unverified (Dennett on orders of intentionality). The three *PNAS* papers the episode could not open are now read through Europe PMC (`source-ledger.yaml`)
**Command surface:** `miaco` 0.20.14, measured 2026-11-16 (`miaco schema parts`, `miaco schema stages`)

Claim marks, as in the episode: ✅ scholarship with a verified ledger row · 🔶 analogy on a verified command surface · 🔶 PROPOSAL not implemented · ⟂ contrast, where the analogy fails on purpose.

## Context layer

**Terms.** *Theory of mind* is the capacity to attribute mental states, such as beliefs and desires, to oneself and to others in order to explain and predict behaviour. A *false-belief task* tests whether someone can attribute a belief they know to be false. The *intentional stance* treats attributing beliefs and desires as a strategy for predicting a system. *BDI* (belief, desire, intention) is an agent architecture built from that vocabulary. *Metacognition* is knowledge and monitoring of one's own cognition. Theory of mind points outward, metacognition inward.

**Where this teaching begins and ends.**

- **Begins** with the fifth point on Mietta's board: two stick figures and a box. One puts a marble in the box and leaves, the other moves it. The question: when she comes back, where will she look?
- **In scope:** theory of mind as attribution; its origin (Premack and Woodruff 1978); the false-belief paradigm (Wimmer and Perner 1983); the intentional stance; BDI and Bratman's partial plans; metacognition as the inward counterpart; the 2023–2025 dispute over language models and false-belief tasks; multi-agent debate as the nearest precedent for two opposed calls.
- **Out of scope:** the neuroscience of theory of mind; clinical research beyond the history of the test; the theory-theory and simulation-theory debate beyond naming it; any claim that a model has or lacks a theory of mind.
- **Ends** where Chapter 6 hands over: "Five fields explain how a request can be broken apart safely. None of them says what happens to the pieces afterward. That is the last chapter." Chapter 7 (exit transition, planning and state transition) is not one of the five fields. Its sources stay in the episode packet, `miadi-chronicle://44/foundations/miaco-decompose/exit-transition.md`.

**Crosswalk.** `delegation-and-adjustable-autonomy/` uses Cohen and Levesque and the BDI line for commitment. This packet uses BDI only to separate an engineering vocabulary from a claim about minds.

## Intent understanding

**Current reality.** Chapter 6 is not filmed. Its narration is a draft corrected against the episode's field file. The June draft called `adversarial-consensus` "four directions of models reasoning about one another", which is neither what the strategy does nor what theory of mind is. The script marks the 2025 *PNAS* exchange as unverified.

**Desired outcome.** A packet that a person filming Chapter 6, or an agent revising it, opens and finds: the field's limits, its concepts with checked sources, the dispute stated as open with both sides quoted, the one place the command models another mind, and how the field serves RISE.

**Decisions this packet supports.** Whether the Chapter 6 narration can be filmed as drafted, and whether its "(unverified)" mark on the 2025 exchange can be lifted. Where a RISE pass writes down what it attributes to a person.

## Core concepts

- **Origin.** In 1978 "Premack and Woodruff launched a small industry by asking in their seminal paper, 'Does the Chimpanzee have a theory of mind?'" (*Behavioral and Brain Sciences*, DOI 10.1017/S0140525X00076512). The view that folk psychology is a theory is called theory-theory. ✅ (V5, B-T1)
- **False belief.** Wimmer and Perner (1983, *Cognition* 13(1), 103–128, DOI 10.1016/0010-0277(83)90004-5) built the first false-belief paradigm, the root of the Sally–Anne test. It separates attributing a belief from reading behaviour. ✅ (B-T2, tertiary page carrying the DOI)
- **The intentional stance.** Dennett's book of that name treats belief-desire attribution as a predictive strategy. ✅ bibliographic record (B-T3) His orders of intentionality (beliefs about beliefs) are unverified. (B-T3b)
- **BDI.** Rao and Georgeff (ICMAS 1995): "These mental attitudes determine the system's behaviour and are critical for achieving adequate or optimal performance". The vocabulary is an engineering formalism, not a claim that an agent believes anything. Bratman (1987) supplied intentions as parts of partial plans. ✅ (B-T5, B-T4 record)
- **Metacognition.** Flavell (1979, *American Psychologist*, DOI 10.1037/0003-066X.34.10.906) names "four classes of phenomena: (a) metacognitive knowledge, (b) metacognitive experiences, (c) goals (or tasks), and (d) actions (or strategies)". SEP has no entry titled "Metacognition". ✅ (B-M1, B-M2)

## Language models and false belief: an open dispute

- Kosinski reported that ChatGPT-4 "solved 75% of the tasks, matching the performance of six-year-old children observed in past studies" (arXiv 2023; *PNAS* 2024, with 40 tasks each built of eight scenarios). ✅ (B-L1, B-L2)
- Ullman: "small variations that maintain the principles of ToM turn the results on their head". ✅ (B-L3)
- Pang et al. (*PNAS* 2025) ask that the controls "be expanded by examining other alternatives like associative learning". ✅ (B-L6)
- Kosinski's reply, "Generalizable ability to track beliefs could be the most parsimonious explanation", agrees "that associative learning likely explains many apparent mental-processing feats in both LLMs and humans", and then argues that "positing that the model has developed a capability to encode characters' beliefs may be the more parsimonious explanation". ✅ (B-L7)

The exchange ends with the question open. Chapter 6 presents it that way.

## Bridge to `miaco decompose run`

`adversarial-consensus` makes "2 calls, PDE_FULL_JSON_SCHEMA, optimistic ∥ critical". ✅ (`miaco schema stages`, 0.20.14) How the two become one result is not shown there.

| field concept | command surface | mark | note |
|---|---|---|---|
| modelling another mind | two opposed readings of one prompt | ⟂ | two stances on one text are not two minds attributing beliefs to each other |
| multi-agent debate | two parallel calls | ⟂ note | the nearest precedent is debate between model instances, which "propose and debate their individual responses and reasoning processes" (B-L4); it exchanges text, it does not model mental states |
| modelling the author's mind | `context.assumptions[]` | 🔶 weak | the decomposition writes down what it takes the author and their situation to be; the one place it points at another mind, and where a false belief about the author would hide |
| orders of intentionality | none | 🔶 PROPOSAL | no depth parameter exists in the contract |
| metacognition | none | ⟂ | a second call reading the first call's output is not a system knowing its own thinking |
| BDI | none shown | 🔶 PROPOSAL | the contract has intents (`primary`, `secondary`), not typed beliefs and desires |

## Where the comparison stops

- Engines checking one another are not modelling one another. ⟂
- A second call reading the first is not metacognition. ⟂
- The command has no depth-of-attribution setting. 🔶 PROPOSAL at most

## Must not claim

That the command, or any engine it runs, has a theory of mind. Also not: that `adversarial-consensus` is models reasoning about one another, or that the language-model dispute is settled either way.

## How this field serves RISE

RISE is Reverse engineering, Intent, Specifications, Exportation (`/etc/claude-code/llms-rise-framework.txt`, v1.3.0).

| RISE phase | what theory of mind gives it | mark |
|---|---|---|
| **Reverse engineering** | RISE asks of a prototype "What desired states were the original creators working toward?" That is attributing goals to people who are not there to answer. Taken as the intentional stance, it is a predictive strategy, not a fact about them, and a false belief about the makers is its likeliest error. | 🔶 on ✅ (B-T3) |
| **Intent** | The main use. "What specific result does the user want to create?" asks the extractor to attribute a desire. A PDE's `context.assumptions[]` is where such attributions are written so the person can find a false one. The field's lesson for a decomposer points at the author. | 🔶 |
| **Specifications** | RISE wants a spec complete enough for another LLM or developer to "re-implement the entire system from scratch, without needing access to the original source code". The writer knows what the reader has not seen, the structure of a false-belief task. The spec has to be written from a model of what the reader lacks. | 🔶 on ✅ (B-T2) |
| **Exportation** | RISE exports per audience (technical documentation, stakeholder communication, user experience, development team), each export attributing to its reader what they know and want. Its test asks whether "another LLM" would implement the spec adequately, which assumes the receiving model tracks what the spec says. Whether models track beliefs is the open dispute above. RISE's "Moment of Truth" is the author monitoring their own spec: metacognition belongs to the person; a model re-reading its spec is a loop. | ⟂ on ✅ (B-L1, B-L3, B-L6, B-L7, B-M1) |

Theory of mind serves **Intent** and **Exportation**: it says whose mind a RISE pass is modelling at each end, the person who wants something and the reader who will build it.

## What this pass changed from the episode files

1. The three *PNAS* papers (B-L2, B-L6, B-L7) are verified through Europe PMC, where they are open access. *PNAS* still answers 403.
2. Kosinski's reply does not simply concede. It agrees associative learning explains many feats and argues that belief encoding may be the more parsimonious explanation. The episode's "reportedly concedes ground" is half of it. Chapter 6's "(unverified)" mark on the 2025 line can be lifted, with the line stating both halves.
3. V5 and B-T6 are the same SEP page and are one row (V5). Its authors are Daniel Hutto and Ian Ravenscroft, revised 2025-11-06.
4. The archive.org copy of *The Intentional Stance* (B-T3) carries publication date 1989. The episode's 1987 is not confirmed on the page opened.

## Gaps

- Dennett's orders of intentionality (B-T3b) stay unverified: philpapers answers 403.
- No source covers metacognition in language models.
- Chapter 7's field (planning and state transition, C-S1 to C-S10) is outside this family.
