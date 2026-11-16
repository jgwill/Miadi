# Speech-Act Theory, for teaching `miaco decompose run` — foundations packet

**Date:** 2026-11-16 · **Method:** deep-research-foundations. Carried from the Episode 44 field file and chapter script, every source re-opened online on 2026-11-16 by a research agent of the Mia seat on Episode 44 (Opus 5.5) · **Status:** initial · **Address:** `miadi-foundation://miaco-teaching-speech-act-theory`
**Grounds:** Episode 44 (miadi-chronicle://44), Chapter 3 "Words that commit", and the command that chapter teaches, `miaco decompose run`
**Family:** the Episode 44 teaching family, packet 2 of 5: [pragmatics](../miaco-teaching-pragmatics-and-implicature/) → speech acts → [phenomenology of intentionality](../miaco-teaching-phenomenology-of-intentionality/) → [hermeneutics](../miaco-teaching-hermeneutics/) → [theory of mind](../miaco-teaching-theory-of-mind/)
**Carried from:** `miadi-chronicle://44/foundations/miaco-decompose/speech-acts.md`, `chapter-03-words-that-commit-script.md` in the same vessel, and rows A-S6 to A-S13 (and C-S9, folded into A-S7) of the episode's `source-ledger.yaml`
**Asked for by:** Guillaume, voice take 261116132656
**Verification:** mixed. 9 sources, 8 verified on 2026-11-16, 1 unverified (FIPA ACL, no host serves it). One row is new in this pass (`source-ledger.yaml`)
**Command surface:** `miaco` 0.20.14, measured 2026-11-16 (`miaco decompose run --help`)

Claim marks, as in the episode: ✅ scholarship with a verified ledger row · 🔶 analogy on a verified command surface · 🔶 PROPOSAL not implemented · ⟂ contrast, where the analogy fails on purpose.

## Context layer

**Terms.** A *speech act* is an act performed by saying something. Austin separates the *locutionary* act (saying something meaningful), the *illocutionary* act (what is done in saying it: asserting, promising, warning) and the *perlocutionary* act (what is brought about by saying it: persuading, alarming). *Felicity conditions* are what an act needs to succeed. A *misfire* is an act that fails to happen at all. *Uptake* is the hearer taking the act up. *Direction of fit* says whether the words must match the world or the world must match the words.

**Where this teaching begins and ends.**

- **Begins** with the second point on Mietta's board, where she writes *I bet you* and leaves the sentence unfinished. The question: what does saying something do, and when does it succeed?
- **In scope:** Austin's three acts, felicity conditions, misfires and abuses, uptake; Searle's five classes and direction of fit; agent communication languages built on speech acts (KQML) and speech acts as planning operators.
- **Out of scope:** performativity after Austin (Butler, the ethnography of performance), held in `linguistic-relativity-indigenous-epistemology/speech-act-theory.md`; the FIPA ACL specification text, which no reachable host serves; formal semantics of agent languages; indirect speech acts (see Gaps).
- **Ends** where Chapter 3 hands over: "An act is aimed at something. The next field is about that aim." The next packet is [`miaco-teaching-phenomenology-of-intentionality`](../miaco-teaching-phenomenology-of-intentionality/).

**Crosswalk.** `linguistic-relativity-indigenous-epistemology/speech-act-theory.md` applies felicity to story transmission. `delegation-and-adjustable-autonomy/` reads an approval as an act that succeeds only when taken up. The uptake contrast below is the start of Episode 44's Chapter 7 (exit transition), whose sources stay in the episode packet.

## Intent understanding

**Current reality.** Chapter 3 is filmed. Its script lists six child kinds, measured on `miaco` 0.19.0. On 2026-11-16 the command is 0.20.14 and has nine. The KQML row in the episode rested on a page that does not mention speech acts.

**Desired outcome.** A packet that a person teaching Chapter 3, or an agent revising it, opens and finds: the field's limits for this teaching, its concepts with checked sources, the bridge to the command as it stands now, the contrasts, what must not be said, and how the field serves RISE.

**Decisions this packet supports.** Which speech-act claims Chapter 3 may state. How a RISE export can tell "landed" from "taken up".

## Core concepts

- **Three acts in one utterance.** Austin, *How to Do Things with Words* (1962), from the 1955 William James Lectures, replaces the contrast of constative and performative with "a more general theory of locutionary, illocutionary and perlocutionary acts". ✅ (A-S6, tertiary; A-S7)
- **Felicity conditions.** "There must exist an accepted conventional procedure having a certain conventional effect, that procedure to include the uttering of certain words by certain persons in certain circumstances" (Austin 1962, p. 14, as quoted in SEP). ✅ (A-S7)
- **Misfires and abuses.** "Failures of felicity fall into two classes: misfires and abuses. The former are cases in which the putative speech act fails to be performed at all." ✅ (A-S7)
- **Uptake.** "I cannot bet you $100 on who will win the election unless you accept that bet. If you do not accept that bet, then I have tried to bet but have not succeeded in betting." ✅ (A-S7)
- **Searle's five classes.** "representatives (or assertives), directives, commissives, expressives, and declarations", sorted by illocutionary point, direction of fit and expressed psychological state (*Language in Society* 5(1), 1976). ✅ (A-S9) *Speech Acts* (1969) gives the conditions for a promise. ✅ (A-S8, tertiary)
- **Direction of fit.** A shopping list and a detective's list of the same purchases differ: the shopper's list "exhibits world-to-word direction of fit", the detective's "has word-to-world direction of fit". Assertions fit words to world, commands fit world to words. ✅ (A-S7)
- **Agents talk in speech acts.** KQML's set of performatives "defines the permissible ``speech acts'' agents may use" (Finin et al. 1994). ✅ (F-1994) Cohen and Perrault (1979) model "speech acts as operators in a planning system". ✅ (A-S10) FIPA dissolved as a Swiss body in 2005 and an IEEE standards committee took its place. ✅ (A-S13) The FIPA ACL text itself could not be opened. (A-S12, unverified)

## Bridge to `miaco decompose run`

| field concept | command surface (0.20.14) | mark | note |
|---|---|---|---|
| a closed vocabulary of acts | `--child-kind milestone \| issue \| sub-task \| follow-up \| refinement \| sibling \| screenwalk-review \| point \| lane` | 🔶 | the shared shape is "a closed set of act types", not Searle's classes |
| felicity, misfire | "milestone and screenwalk-review are roots and are mutually exclusive with --parent/--parent-path; all other kinds require a parent"; a `refinement` names the prior version as parent and gets "new UUID, never overlay"; `--mission` is accepted "only with --child-kind lane" | 🔶 the strongest fit in the episode | the command refuses an ill-formed act before it happens, the way a misfire voids one |
| uptake | none | ⟂ | nothing records that anyone accepted the acts a decomposition proposes. `--mission` stores the dispatching mission's id "in provenance as mission_id": where a decomposition came from, not who took it up |
| perlocutionary effect | whatever happens after the folder is written | ⟂ | outside anything the command can see |
| commissive | the child kinds | 🔶 | they resemble acts that commit the speaker; they are not commissives in Searle's sense |

## Where the comparison stops

- **No uptake.** A decomposition is an offered bet with nobody there to accept it. ⟂ Chapter 7 starts here.
- **No sight of effects.** The perlocutionary effect is outside the command. ⟂
- The clip's applications (agent commitment tracking, editorial correspondence templates, multi-agent negotiation protocols) have precedent in agent languages built on speech acts (F-1994 ✅), but `miaco` does not implement them. 🔶 PROPOSAL

## Must not claim

That a child kind *is* a commissive in Searle's sense. It resembles one. Also not: that the command records whether anyone took up what it proposes, or that `miaco` implements commitment tracking or negotiation.

## How this field serves RISE

RISE is Reverse engineering, Intent, Specifications, Exportation (`/etc/claude-code/llms-rise-framework.txt`, v1.3.0).

| RISE phase | what speech-act theory gives it | mark |
|---|---|---|
| **Reverse engineering** | The specification written from an existing prototype is the detective's list: word-to-world, its job is to match what the prototype does. | 🔶 on ✅ (A-S7) |
| **Intent** | Intent refinement turns that report into a "Desired Outcome Definition". The direction of fit reverses: the outcome is now what the world is to be made to match. | 🔶 on ✅ (A-S7) |
| **Specifications** | A specification is the shopper's list: world-to-word, the implementation's job is to conform to it, which is the direction of fit of a directive. RISE's landing rules work as a conventional procedure: specs live in `rispecs/`, `SPEC.md` is the master of its folder, and `_archived_*.md` files are frozen ("do not implement from them"). Implementing from an archived spec is a misfire in shape. | 🔶 on ✅ (A-S7, A-S9) |
| **Exportation** | The main use. RISE v1.3.0: "The export is complete when the episode that prompted it lists its products in `episode.yaml`." That records that the export landed. It does not record uptake, that an implementer accepted the spec as the one they build from. By Austin's bet, an export nobody takes up is an attempted act. The same contrast the chapter names for decompositions applies to exports. | ⟂ on ✅ (A-S7) |

Speech-act theory serves **Specifications** and **Exportation**: it says what kind of act a spec is, when that act is well formed, and what it still lacks once it has landed.

## What this pass changed from the episode files

1. `miaco` 0.20.14 has nine child kinds, not six: `screenwalk-review`, `point` and `lane` are new, `screenwalk-review` is a root beside `milestone`, and `--mission` is valid only with `lane`. The Chapter 3 script lists six. Its claim still holds and has a third example of a refused act.
2. The KQML Wikipedia page (A-S11) does not mention speech acts. Its support is narrowed, and Finin et al. 1994 (F-1994, new) carries the speech-act claim from the paper's own text.
3. Cohen and Perrault (A-S10) is now verified through its abstract (Semantic Scholar API). The publisher page still answers 403.
4. The episode's C-S9 (the same SEP page, the second half of the bet quote) is folded into A-S7.
5. The Wikipedia page for Searle's *Speech Acts* (A-S8) now carries a notice that it "appears to incorporate text from a large language model". It anchors only the 1969 Cambridge University Press record.

## Gaps

- FIPA ACL's specification text is unreachable (A-S12). Cite it only from a host that serves the text.
- Austin (1962) and Searle (1969) were read through SEP and Wikipedia, not opened as primary texts.
- Indirect speech acts, named in the pragmatics clip, are grounded nowhere in this family.
