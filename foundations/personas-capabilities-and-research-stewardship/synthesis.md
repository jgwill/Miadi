# Synthesis

Finding codes are this packet's own (F1 to F12). Each names the lane findings behind it.
Decisions D1 to D8 are proposals for Guillaume and the seats he names.

## What the six lanes say together

**F1. Responsibility belongs on an assignment, not on a persona.** CRediT, RACI and PROV record a
role per output, task or activity (L2 F1). No persona or agent specification models responsibility
or the assignment of a capability to an agent: CrewAI `role` and OpenPersona `identity.role` are
free text (L1 F2). The factory has to design the record that joins a persona, a responsibility and
one packet.

**F2. Capability and permission are separate from persona, and only access control separates
permission at all.** The governed standards, A2A AgentCard and Agent Skills, describe capability
and say nothing of persona (L1 F3). Only RBAC and object capabilities separate permission from the
actor; CRediT, RACI, PROV and data stewardship record responsibility and grant nothing (L2 F2).

**F3. A persona's voice does not make it do the work. Procedure does.** Persona text alone gave no
gain across 162 roles and 2,410 questions (L3 F1, Zheng et al.). Where roles helped, the role text
carried a procedure with outputs: removing it in ChatDev cut executability from 0.88 to 0.58
(L3 F2). Evidence is against personas as a coverage mechanism, and no study tests several personas
covering a fixed contract (L3 F4).

**F4. Coverage comes from independent lanes and a gap-finding function.** Perspectives widened the
sources (unique references nearly doubled in STORM) more than they raised recall, and Co-STORM's
moderator, which asks from unused information, mattered more than adding experts (L3 F3).

**F5. One actor may hold several responsibilities and several may share one, within limits.**
Every framework that speaks to it allows both. The limits are separation-of-duty constraints and
one accountable holder per task (L2 F3). Delegation leaves responsibility with the delegator
(L2 F4).

**F6. A steward acts for someone who keeps the decision.** DAMA gives approval to the data owner,
OCAP separates ownership from stewardship, CARE places authority with the people the data concerns
(L2 F5).

**F7. Methods fail when they change without a recorded reason.** 43 of 47 Cochrane protocols
changed majorly before the review, and 4 of 64 outcome discrepancies were explained (L4 F1).
Revision needs a pre-written trigger and a named decider (L4 F2). Earlier outputs stay readable
because published versions are frozen and new ones link back (L4 F3). Methods text loses
provenance when it cites a source without an exact version (L4 F5).

**F8. `deep-research-foundations` shows the failure F7 describes.** Four copies exist. Three are
identical; the package copy that `@miadi/foundations` ships is 11 lines ahead (L5 §7). None records
a version history or why it differs. The kit copy carries another creator's templates and private
notes path, inherited from the fork.

**F9. The factory's three data files are mostly unread and internally inconsistent.** Only the
admin editor, the tide header (through `lib/factory-agents.ts`) and tests reach them; the voice
pages use 12 hard-coded personas in `packages/voice/src/personas.ts` (L5 F1, F2). 22 of 78 persona
capability names and 28 of 39 mode capability names match no capability id (L5 F4). The spec's own
STATUS says the system "NEVER WORKED SATISFACTORILY" and calls modes and capabilities "all dead
config" (L5 §4).

**F10. The factory already names seats for their responsibility in one place.**
`external-research-contributor` concluded that a seat "is named for what it offers" and that
"role, client profile, credential and contribution are separate things, a skill is not a
permission" (L5 §6). The kit's teams are named for outcomes (L5 §5). The three steward bots are
not: Kherix is a Hermes profile, MiaClaw an OpenClaw identity, AvaClaw only a token name (L5 F5).

**F11. A discussion of a packet needs shared ground, and the packet has to carry it.** Every
discussion source opened ties understanding to shared terms, a stated purpose and a way to check
understanding (L6 F1). Clark and Brennan: understanding is reached "to a criterion sufficient for
current purposes", so the purpose sets the criterion. Toulmin gives a claim its data, warrant,
qualifier and rebuttal. Citations raise trust "even when the citations were random" (Ding et al.),
so a citation list is not evidence until checked (L6 C7).

**F12. Intent comes before the terms, in Wilson and in Kovach, and a stated purpose opens
mainstream research too.** Wilson's chapter 2 opens with "my motivations as a researcher" (p. 33);
"The first step in justifying a strategy of inquiry is to situate the research and researcher"
(p. 35), a step he takes with Denzin and Lincoln (2000) and Hanohano (2001); axiology asks "what
will this knowledge be used for" (p. 34). Ceremony is "preparation that happens long before the
event" (pp. 60-61) and needs "setting the stage properly" (p. 69, verdict "Holds" in Guillaume's
study `LEDGER.md`). Kovach found "a clear understanding of
purposefulness and motivation" and "space for self-location" (pp. 43-44). In the pages opened, no
source says that a ceremony begins with an intention, and mainstream texts also start from a stated
worldview or question, so the sources do not support an "intent against no intent" contrast
(L6 F2, F3, C2). Guillaume's literature review was not found; two agent-written files on the system
attribute "prepared with intention" to Wilson where p. 69 has no such words (L6 F4).

## Stewardship responsibilities by persona type, capability and phase

This table is the proposal for the section of `deep-research-foundations` that named Kherix,
MiaClaw and AvaClaw (D1). Each responsibility has named outputs (F3), is recorded per packet as
an assignment (F1), and may be held by any persona of the stated type.

| code | responsibility | persona type that holds it | capabilities it needs | phases | named outputs |
|---|---|---|---|---|---|
| SR1 | intent | the person asking; a lead seat drafts it only as "proposed, not confirmed" | read the request and its sources; quote exactly | 0, before any search; returned to at closing | the opening statement in `intent-understanding.md`: who asks and through whom, why, what the result serves, who it answers to, what would change the question |
| SR2 | decomposition and briefing | lead seat | read local context; write lane briefs with objective, output format, tools, boundaries | 1, 2 | field list in `context-layer.md`; one brief per lane |
| SR3 | field research | research lane, one per field, independent of the others | web search and fetch; read local files; write one lane file | 3 | `lanes/<code>-<field>.md` with its sources |
| SR4 | gap finding | a lane or seat that did not write the lanes | read every lane file; ask from what no lane covered | 4 | gap list; follow-up lanes when risk is high |
| SR5 | sources and verification | a fresh reader that did not write the claim it checks | open sources; check claims against them | 3, 4, 6 | `verified` per source in `source-ledger.yaml`; claims checked |
| SR6 | synthesis | lead seat | read all lanes; write findings with their lane codes | 5 | `synthesis.md` |
| SR7 | placement and distribution | lead seat | commit and push to the consuming repo; release the package; relate it where it grounds | 6 | the packet in `foundations/<topic>/`; the package version; the episode holding or other relation |
| SR8 | transmission and discussion | a companion persona, after SR5 | read the packet; state its own capabilities and limits; check back on a term before building on it; speak with the person | after 6 | the discussion, grounded in the parts listed below (F11) |
| SR9 | decisions the packet cannot make | the people who hold them, named by the lead seat | none; the seat names, it does not decide | 0, 6 | the names, in `intent-understanding.md` or the README |

What a packet supplies so that SR8 can hold a discussion (L6 M1, ours): the purpose in the
person's words with its confirmation status, a glossary, the evidence state of each claim, claim
records with data, warrant, qualifier and rebuttal where a claim carries a decision, open
questions, a list of what must not be claimed, ledger rows with page and verified flag, and the
discussing persona's capabilities and limits. The persona that discusses is defined from this list:
its capabilities are reading and checking these parts, and its role is to keep the discussion
inside them.

Rules that come with the table:

- One accountable holder per packet, named in the README; usually the lead seat that answers to the
  person (F5).
- SR5 is not held by whoever wrote the claim it checks (F5, separation of duty).
- A persona's voice is used in SR8, after verification, and not as the means of coverage (F3).
- A lane handed work by another records its delegator (F5).

## Decisions proposed

- **D1.** Replace the steward names in `deep-research-foundations` with SR1 to SR9.
- **D2.** Make an opening statement of intent, in the asking person's words, the first phase of the
  method, before any search (F12, L6 M2). The method calls it "ceremonial" only where the person
  does (L6 M4). At closing the packet returns to the statement and says what changed, without a
  score (L6 M3).
- **D3.** Default placement becomes distribution: the packet lives in the repo that consumes it,
  ships in a package where one exists (`@miadi/foundations`), and is related to what it grounds (an
  episode through the foundation door, or any artefact in a repo without the Chronicle). QMD
  indexing is an option. Guillaume, 2026-11-22.
- **D4.** One canonical copy of the method, with a version and a change log whose entries give a
  reason (F7, F8). Where it lives is jgwill/miadi-orchestration-kit#167's question.
- **D5.** Each packet records the method version it followed and its deviations. Earlier packets
  that name Kherix, MiaClaw and AvaClaw (`hAWK` and four others, L5 §5) stay as written.
- **D6.** Remove the fork residue from the kit copy: `agent-templates.md` (another creator's
  audience and tools) and the private notes path in `orchestration-patterns.md`.
- **D7.** For the factory's persona layer: three records linked by id (persona, capability,
  assignment), permissions on the assignment and default-deny (L1 E1 to E3), a mode as an override
  on a persona (L1 E4), and export to Agent Skills and A2A rather than adopting OpenPersona or
  persona-json, which are early (one contributor; 3 stars and no release) (L1 F4).
- **D8.** Before redesigning `data/`, settle jgwill/Miadi#679 D1 (delete the old session routes),
  because two of the readers go with it, and decide whether the voice personas and the factory
  agents list join the new model (F9).

## Cautions

- The persona evidence comes from code, MMLU, trivia and wiki writing, mostly with 2023 to 2024
  models (L3 §4). Nothing here measures persona assignment in research packets.
- RBAC, RACI and role theory assume human actors; using them for personas is extrapolation (L2 C2).
- Method-revision evidence comes from health research (L4 §4); copying its registry apparatus onto
  an internal method has a cost with no measured benefit here.
- SR1 to SR9 are this packet's design, derived from the sources; no source prescribes them.
- Wilson pp. 32 to 44 were read as page text in Guillaume's study; pp. 56, 60-61, 69, 132 and 137
  through its `INDEX.md` and `LEDGER.md`. The lead seat checked the p. 33 and p. 35 quotations
  against `text/pp32-44.md`.
  Kovach 2009, Smith and Creswell were not opened (L6 C1, C6). Two-Eyed Seeing rests on the Bartlett,
  Marshall and Marshall abstract; Elder Albert Marshall is the living source (L6 C4).
- The limits in `ritual-design-indigenous-research-paradigms/field.md` hold here: no sacred
  stories, no generalising across Nations (L6 C5).
