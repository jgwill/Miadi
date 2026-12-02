# 14 — A conversation about a drawing, with several people and agents

> **Proposed**, 2026-12-02. Specification only. It extends what she does to the drawings of a specification: an ERD, a state machine, a sequence. Drawn in `her_records.erdf.json` (`Drawing`, `Remark`, `Proposal`) and `conversation_about_a_drawing.sqdf.json`.

## Where it comes from

Guillaume, 2026-12-02, to this seat: "working with diagrams, you know, you're offering the user the capability of having a conversation, intelligent conversation about the diagram. So there are multiple users having a discussion with diagrams and things like that. And basically it's going to be very important that we are capable of supporting that." And: "we could start using that tool at the specification level to try to review and correct and understand what we're doing in advance toward full completion of capabilities and feature that we expect to have."

He named in the same message the component that will hold the drawing tools: the **Weaverbird**, "which will probably be absorbing a few prototype, such as jgwill/smcraft (StateLoom) and maybe more". No record of the Weaverbird exists yet: searched on 2026-12-02 in jgwill/miadi-orchestration-kit, jgwill/Miadi `rispecs/` and `docs/`, the chronicle's staging folder and jgwill/smcraft.

## Desired outcome

Several people and agents hold one conversation about a drawing of the work. Each one points at an element (an entity, a relation, a state, a message), says something about it in their own name, and is answered there. The drawing changes only when the person who answers for the work rules on a proposed change. She keeps the conversation as a thread she follows, so whoever comes back to it finds what was said about each element, what was proposed, and what was ruled.

## Current reality

- **One person and one agent can already talk at a drawing.** jgwill/smcraft Spec 83 (the stage and the marks) lets an agent show a person a step on the canvas and lets the person mark an element back (`<drawing>.marks.json`). Spec 84 (talking on the canvas) lets a person record a take at a drawing, with "the drawing, the system, the element in focus, the marks waiting on an agent", and hear Mia answer while the canvas walks through her reply. `smcx presence` lists who is on a board.
- **The system of a specification is checkable.** Stateloom's `check_system` reports where names crossing between drawings disagree, and `generate_rispec` gives back prose to read against the specification. Her own system passes it (0 errors, 0 warnings).
- **What is not there.** A conversation with more than one person and more than one agent at one drawing. A record that keeps each remark with the element it is about and who said it. A way for a remark to become a proposed change that the person rules on before the drawing changes. RISE 2.3.0 holds two of these questions for 3.0.0: which side is trusted when prose and drawing differ (D1), and a `#<Element>` fragment on `rise://` addresses (D4).

## What she does in such a conversation

| She | With which operation | Kept in |
|---|---|---|
| follows the conversation as one thread, whose concern is the question the drawing is meant to answer | `follow_thread`, the drawing's board as the place of work | `Watch` |
| keeps each remark with its speaker, its element and its kind (observation, question, proposal) | `request_summary` on the conversation, a remark lifted the way a commitment is | `Remark` |
| turns a remark that would change the drawing into a proposal, never into an edit | `prepare_decision` with the change written as elements added, renamed or removed | `Proposal`, `ReturnPoint` |
| asks before quoting a remark outside the conversation | `ask_consent` | `ConsentAsk` |
| applies a ruled proposal: the drawing changes, the system is checked again, the prose that names the element follows | `route_by_purpose` to the keeper of the specification | `Route`, the commit |
| tells everyone in the conversation what was ruled and what changed | `report` | `Act` |

## Rules of the conversation

1. Each remark is said in the speaker's own name, person or agent. An agent relaying a person's words marks them as the person's.
2. A remark points at one element when it can. Without an element it points at the drawing.
3. Nothing a remark says changes the drawing. A change is a proposal, and the person who answers for the work rules on it.
4. The capture of the conversation stays the authority. Her summary of it is labelled as hers and corrections are kept (Iggy's four rules, `13` § 1).
5. A ruled change is applied to the drawing and to the prose together, and stateloom's check runs before it is committed.

## The records it adds

Drawn in `her_records.erdf.json`:

- `Drawing`: one drawing of a system (its file, its kind: data, behaviour, usage, decision).
- `Remark`: what one speaker said about one element of a drawing, in a conversation she follows.
- `Proposal`: a change to a specification or a drawing, written under Iggy's four rules (`proposals/README.md`), from a remark or a screenwalk, waiting for a ruling.

## Relation to the Orpheus companion and the Weaverbird

- **The Orpheus companion** (jgwill/miadi-orchestration-kit, branch `claude/orpheus-companion-specs-g7tg4b`, `rispecs/orpheus-episode-companion/`) models itself on the mia-episode-companion. Guillaume, 2026-12-02: the interlocutrice's definitions will be used to include her in it. Which parts it takes and how it names them is its keeper's to say.
- **The Weaverbird** is to hold the drawing tools she uses here. Until it has a record, she relies on stateloom (`@miadi/stateloom-*`, jgwill/smcraft) as it is.

## Creative Advancement Scenario

**Creative Advancement Scenario**: Three readers and her, at her own ERD

**User Intent**: Guillaume, Iggy and Mia want her records to say what today's screenwalk showed.
**Current Reality**: `her_records.erdf.json` is on the board. A screenwalk of 2026-12-02 showed a record the drawing lacks.
**Natural Progression Steps**:
  1. Guillaume marks `Watch` and says the record he saw is missing. Iggy adds a remark on the same element. Mia answers by walking the drawing.
  2. She keeps both remarks with their speakers and turns Guillaume's into a proposal, citing the screenwalk's moment.
  3. Guillaume rules: kept, with one change.
  4. The keeper applies it to the drawing and to `05`, the check passes, the commit lands, and she reports to all three.
**Achieved Outcome**: The drawing and the prose say the same thing, and each change can be traced to who said it, where, and who ruled.
**Supporting Features**: stateloom marks and presence, her watch and remarks, `proposals/`, `prepare_decision`.
