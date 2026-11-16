# Pragmatics and Implicature, for teaching `miaco decompose run` — foundations packet

**Date:** 2026-11-16 · **Method:** deep-research-foundations. Carried from the Episode 44 field file and chapter script, every source re-opened online on 2026-11-16 by a research agent of the Mia seat on Episode 44 (Opus 5.5) · **Status:** initial · **Address:** `miadi-foundation://miaco-teaching-pragmatics-and-implicature`
**Grounds:** Episode 44 (miadi-chronicle://44), Chapter 2 "What the prompt implies", and the command that chapter teaches, `miaco decompose run`
**Family:** the Episode 44 teaching family, packet 1 of 5: pragmatics → [speech acts](../miaco-teaching-speech-act-theory/) → [phenomenology of intentionality](../miaco-teaching-phenomenology-of-intentionality/) → [hermeneutics](../miaco-teaching-hermeneutics/) → [theory of mind](../miaco-teaching-theory-of-mind/)
**Carried from:** `miadi-chronicle://44/foundations/miaco-decompose/pragmatics.md`, `chapter-02-what-the-prompt-implies-script.md` in the same vessel, and rows A-S1 to A-S5 of the episode's `source-ledger.yaml`
**Asked for by:** Guillaume, voice take 261116132656
**Verification:** live-web-verified. 5 sources, 5 verified on 2026-11-16 (`source-ledger.yaml`). One is tertiary and one is a bibliographic record only, and the ledger's `via` says which
**Command surface:** `miaco` 0.20.14, measured 2026-11-16 (`miaco schema parts`, `miaco decompose run --help`)

Claim marks, as in the episode: ✅ scholarship with a verified ledger row · 🔶 analogy on a verified command surface · 🔶 PROPOSAL not implemented · ⟂ contrast, where the analogy fails on purpose.

## Context layer

**Terms.** *Implicature* is what a speaker communicates beyond what they say. *Conversational implicature* is the kind a hearer works out by assuming the speaker is cooperating. *Cancellable* means the speaker can withdraw it without contradicting themselves. *Scalar implicature* comes from ordered terms such as *some* and *all*. An implicature is a *defeasible* inference: a guess that new information can overturn.

**Where this teaching begins and ends.**

- **Begins** with the first point on Mietta's board and one sentence under it: *Some of the tests pass.* The question: what does a request mean beyond what it says?
- **In scope:** Grice's Cooperative Principle and its four categories of maxims, conversational implicature, cancellability, scalar implicature as a named kind, and one measured result on language models.
- **Out of scope:** relevance theory and the neo-Gricean debate beyond naming Levinson; presupposition and formal semantics; indirect speech acts, which the filmed clip names but neither this packet nor the speech-act packet grounds (see Gaps); the clip's application "detect disinformation framing".
- **Ends** where Chapter 2 hands over: "Meaning is one side of language. The next field is about what saying something does." The next packet is [`miaco-teaching-speech-act-theory`](../miaco-teaching-speech-act-theory/).

**Crosswalk.** `linguistic-relativity-indigenous-epistemology/speech-act-theory.md` treats Grice inside a survey of speech acts for the Narrative Context Protocol. This packet keeps to what Chapter 2 needs. Episode 44's own packet, `miadi-chronicle://44/foundations/miaco-decompose/`, stays the canonical record of the episode's research. This packet is its published form for one field.

## Intent understanding

**Current reality.** The Episode 44 field file for pragmatics and its Chapter 2 script stand on five sources checked on 2026-09-24. They live only in the episode vessel, so a reader of the `@miadi/foundations` package or a seat in another repo cannot cite them as a packet. The pragmatics clip is filmed.

**Desired outcome.** A packet that a person teaching Chapter 2, or an agent revising it, opens and finds: what the field covers for this teaching, its concepts with checked sources, which bridges to `miaco decompose run` hold and which fail, what must not be said, and how the field serves RISE.

**Decisions this packet supports.** Which pragmatics claims Chapter 2 may state, and in which mark. How a RISE pass treats inferred intent.

## Core concepts

- **The Cooperative Principle.** "Make your conversational contribution such as is required, at the stage at which it occurs, by the accepted purpose or direction of the talk exchange in which you are engaged." Grice groups the maxims under four categories: Quantity, Quality, Relation and Manner. ✅ (A-S1, Grice 1975, pp. 45–47 of the excerpt opened)
- **Conversational implicature** is meaning a hearer works out from the assumption that the speaker is cooperating. ✅ (A-S2)
- **Cancellability.** "generalized conversational implicatures differ from semantic implicatures in being cancelable". *Some athletes smoke* suggests that not all do, and the speaker can add that all do without contradiction. ✅ (A-S2)
- **Scalar implicature** comes from ordered scales of terms, called Horn scales after the linguist Laurence Horn. ✅ (A-S4, tertiary) Levinson's *Presumptive Meanings* (MIT Press, 2000) is the book-length theory of generalized conversational implicature. ✅ bibliographic record only (A-S3)
- **Language models differ as hearers.** Ruis et al. (NeurIPS 2023): "models in three of these categories perform close to random. However, LLMs instruction-tuned at the example-level perform significantly better." ✅ (A-S5)

## Bridge to `miaco decompose run`

| field concept | command surface (0.20.14) | mark | note |
|---|---|---|---|
| meaning beyond the literal | `secondary[].implicit` | 🔶 | each secondary intent records whether it was stated or inferred |
| cancellability | the `implicit` mark, and `ambiguities[]` (`text`, `suggestion`) | 🔶 | an inferred intent is a guess about the author, and the mark shows the author where to say "no, not that" |
| the hearer reasons from the maxims | the engine reading `-p/--prompt` or `-P/--prompt-file` | ⟂ | nothing in `miaco` detects a flouted maxim; the engine infers from training, not from Grice's reasoning |
| one cooperative speaker, one hearer | nine engines: `copilot`, `claude`, `gemini`, `codex`, `pi`, `pva`, `hermes`, `ollama`, `opencode` | ⟂ | each engine is a different hearer (A-S5); the same prompt can imply different things to each |
| scalar reasoning | none | 🔶 PROPOSAL | no evidence the command performs scalar inference as such |

## Where the comparison stops

- The engine does not reason from the maxims. ⟂
- A result measured on specific models and a specific benchmark (A-S5) supports "this varies by model". It gives no figure for any `miaco` engine. ⟂
- The clip's applications, subtext-aware agents and recursive implicature resolvers, are design ideas. `miaco` does not implement them. 🔶 PROPOSAL

## Must not claim

That the command finds what you meant. It guesses what you implied and marks the guess. Also not: that any engine follows Grice's maxims, or an implicature accuracy for any engine `miaco` runs.

## How this field serves RISE

RISE is Reverse engineering, Intent, Specifications, Exportation (`/etc/claude-code/llms-rise-framework.txt`, v1.3.0).

| RISE phase | what pragmatics gives it | mark |
|---|---|---|
| **Reverse engineering** | RISE asks of a prototype "What desired states were the original creators working toward?" Any answer is an implicature drawn from design decisions. It is defeasible and should be marked as inferred, the way `secondary[].implicit` marks an inferred intent. | 🔶 |
| **Intent** | The main use. RISE's intent extraction (creative, structural, advancement intent) mixes what the person said with what was inferred. Cancellability is the requirement that every inferred intent be shown to the person in a form they can reject. | 🔶 on ✅ (A-S2) |
| **Specifications** | SpecLang tells the writer to "Leverage the model's ability to infer intent", and RISE's "Stop When Aligned" warns that further specification "would create unnecessary rigidity". That is the Quantity maxim applied to a spec: as informative as required, and no more. | 🔶 on ✅ (A-S1) |
| **Exportation** | RISE's test for an export is "if another LLM took what was written, would it implement the functionality adequately?" That reader fills in what the spec leaves unsaid, and readers differ widely in how well they do it (A-S5). An export that leaves intent implied should name the reader it was written for. | ⟂ on ✅ (A-S5) |

Pragmatics serves **Intent** first and **Specifications** second: it says which parts of an intent were inferred, and how much a spec may leave to inference.

## What this pass changed from the episode files

1. The Cooperative Principle is now quoted from Grice's text (A-S1). The episode's field file paraphrased it.
2. A-S3 supports only the bibliographic record of Levinson (2000). The page opened does not state the "default interpretation" reading the episode attached to it.
3. A-S4 confirms that Horn scales are named after Laurence Horn and that he took his doctorate at UCLA in 1972. It does not say the scales are named after his dissertation, so the packet does not either.
4. `miaco` moved from 0.19.0 to 0.20.14. The parts this chapter relies on (`secondary[].implicit`, `ambiguities[]`) and the nine engines are unchanged.

## Gaps

- Indirect speech acts, named in the filmed clip, are grounded nowhere in this family.
- Relevance theory, the main alternative to Grice, is not covered.
- No source measures implicature for any engine `miaco` runs.
- Levinson (2000) and Horn's dissertation were not opened.
