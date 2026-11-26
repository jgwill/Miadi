# RISE Specification: a specification and its system of drawings are one model

## Status: 📋 PROPOSED, nothing built in the loom; drawn 2026-11-26 · Issues: jgwill/llms-txt#48 (the RISE text), jgwill/smcraft#35 (the loom), miadisabelle/mightyeagle#28 (the session that builds it)

Guillaume, 2026-11-23: "the RISE Framework should also have a recommendations for upgrade to support the Model Driven Development implied in having runtime diagrams that represent the factory's definitions enabling us to discuss with the `@miadi/stateloom*` […] this proposed binding of a RISE framework spec and its equivalent SYSTEM DIAGRAM with adequate ways to store them given that the element that we write specification for might have more than one diagram of one kind (ex. one or many state-machine, ERD, sequence and soon decision model […]) which will change completely how we will create context together (THIS IS MAJOR)".

This spec proposes the binding. It builds nothing.

**Drawn as** `spec-system-binding.sysdf.json`, beside it: the data of the binding (role data, `spec-system-binding.erdf.json`), the life of a topic's model (role lifecycle, `lifecycle.smdf.json`), and an agent session taking up a topic (role an-agent-takes-up-a-topic, `an-agent-takes-up-a-topic.sqdf.json`). Roles are written in each member's notes until jgwill/smcraft#35 gives a member a role. **Draws the capability:** none yet. No capability row carries the binding while it is only specified; the address is written here when one does.

Since 2026-11-26 the RISE text in effect is 2.3.0 (jgwill/llms-txt@fe71257): a new specification comes with its drawings and one system, which this folder now follows. Three repositories carry the change, each through its own issue: the RISE text (jgwill/llms-txt), the loom (jgwill/smcraft, packages `@miadi/stateloom*`), and this repository's `rispecs/`.

## R — Reverse Engineering

Read on 2026-11-23: jgwill/smcraft `origin/main` at `eab2ab2` and branch `origin/rispec/85-dmdf-decision-model`, jgwill/llms-txt at `d97be8f` (RISE 2.2.0), `miadisabelle/mightyeagle` at `d0fb4d7d`.

### What a system document holds today

- `SystemDefinition` (`bridge-protocol/src/system/definition.ts:30-69`): `settings` (namespace, name, description, notes, reconcile), `members`, `actors`.
- A member is `{ path, notes? }` (`:46-50`). Its kind is its file extension: `.erdf.json`, `.smdf.json`, `.sqdf.json` (`:95-113`).
- Several members of one kind are allowed. Rule Y002 refuses a repeated path or an unknown kind; Y005 refuses two machines with the same name (`check.ts:112-153`). A member has no role and no label, so two ERDs are told apart by their file names and their `notes`.
- Actors are written once in the system and shared by its sequences (`:52-63`, rule L006).
- A system records neither the specification it draws, nor its folder, nor the decomposition or the episode it came from.

### What the loom exports

- `generate_rispec` (`mcp/src/server.ts:1397-1409`) returns markdown and writes nothing. For a system (`mcp/src/system.ts:675-752`) it writes the Creative Intent with the actors, the data, the behaviour of each machine, one Creative Advancement Scenario per replay path, and the open questions.
- It reads a decomposition only through a machine's `settings._source.pdeId`. It never reads a `rispecs/<topic>/` folder, a `.spec.md` or a `.kin.md`.
- The CLI has no rispec command.

### What RISE says today (2.2.0)

- "Drawn Specifications": behaviour is a state machine (`*.smdf.json`), data an entity-relationship drawing (`*.erdf.json`), a usage scenario a sequence drawing (`*.sqdf.json`). "One `*.sysdf.json` lists which drawings belong together. […] A drawing sits beside the spec that cites it."
- "Recording the Export": the episode's `episode.yaml` lists `rispecs:` with `system` naming the system drawing.
- The link between a specification and its system exists only there, in an episode's manifest, and in the prose of a spec that names its drawings. The system does not name its spec.
- The words "model-driven" do not appear. Nothing says which of the two a reader trusts when the prose and a drawing differ, and nothing checks that they agree.
- jgwill/llms-txt#44 is open: a Creative Advancement Scenario may be backed by a sequence document.

### The fourth drawing

- The decision model (`.dmdf.json`, rules D001 to D022, a bounded rule language, typed answers, an evaluator with a rule trace, a ledger replay) is on pull request jgwill/smcraft#33 for jgwill/smcraft#32. It adds `decision` as a member kind of a system.
- It is not merged. Its questions Q1 to Q4 wait for Guillaume, and Q3 asks whether a decision model joins a system at all.
- On that branch the system rispec has no decision section.

### What this repository holds

- 68 topic folders in `rispecs/` before this one. One holds drawings: `session-hooks-interpretation/` (a system, an ERD, a machine, a sequence), made on 2026-11-23. `rispecs/pde/` gained one ERD the same day.
- `rispecs/AGENTS.md` names `*.spec.md`, `*.kin.md`, `*.rispec.md`, `SPEC.md` and `STATUS.md`. It names no drawing file.
- The host's installed copy of the RISE text (`/etc/claude-code/llms-rise-framework.txt`) is 1.3.0. Versions 1.4.0 to 2.2.0 have not reached it.

### Where a drawing already runs

- `@miadi/stateloom-engine` runs a state machine from its document.
- The decision branch carries Episode 564's advance gate as its example (`examples/advance-gate/`): a decision asked of an engine from a drawn model.
- The Factory's own definitions (the lifecycle of a decomposition in `rispecs/pde/06`, the teams, the ceremony states) are written as prose and tables, and coded by hand a second time.

## I — Intent

**Primary intent.** A topic's specification and its system of drawings are one model, kept in one folder and bound from both sides. The prose says why and for whom. The drawings say what exists, how it behaves, how it is used and how it decides. A person and an agent can open the system on the loom's canvas, talk over one element, and change the Factory's definition by changing the drawing.

**What each holds.**

| | holds | is trusted for |
|---|---|---|
| the prose (`SPEC.md`, `*.spec.md`, `*.kin.md`) | the desired outcome, the current reality, the people it serves, the reasons, what is not drawn | intent, and every decision a person made |
| the drawings, bound by one system | entities and their attributes, states and transitions, scenarios, decisions | names, structure and behaviour |

A name the prose gives to an entity, a state, an event or a decision is the drawing's name. When they differ, the check says so and a person decides which one moves.

**What changes in how context is made.** An agent that takes up a topic reads the system first: its members by role, its actors, its scenarios replayed. The prose is read for intent. A discussion with a person happens on a drawing, element by element, and its marks are kept (jgwill/smcraft#30).

## S — Specification

### 1. One system per topic folder, and it names its specification

The system document gains a `binding` block, written by the author or by the tool that creates the system:

```json
"binding": {
  "spec": "SPEC.md",
  "kin": "spec-system-binding.kin.md",
  "rispec": "spec-system-binding.rispec.md",
  "pde": "miadi-pde:1df1d471-604f-4253-bcd2-46ace4d8e19e",
  "episode": "miadi-chronicle://44"
}
```

- `spec` is the topic's master spec, a path relative to the system. It is the only required key.
- `rispec` is where the export is written.
- `pde` and `episode` are optional addresses in the `@miadi/reference-ui` grammar.

The spec names its system in its first lines, as `session-hooks-interpretation.spec.md` already does. The link is then readable from both ends.

### 2. A member has a role, and a kind may have many members

```json
"members": [
  { "path": "pde.erdf.json",                 "role": "data" },
  { "path": "pde-ceremony-in-circle.erdf.json", "role": "ceremony-binding" },
  { "path": "pde-lifecycle.smdf.json",       "role": "lifecycle" },
  { "path": "ceremony-state.smdf.json",      "role": "ceremony" },
  { "path": "ask-and-answer.sqdf.json",      "role": "a-question-answered-in-the-circle" },
  { "path": "advance.dmdf.json",             "role": "shall-the-seat-advance" }
]
```

- `role` is a short kebab-case label, unique in the system. It is what the prose and a person say ("the lifecycle machine"), and what a tool shows instead of a file name.
- `executed: true` on a member says the Factory runs this drawing (an engine loads the machine, an evaluator answers from the decision model, types are generated from the ERD). An executed drawing is the definition. A member without it describes code written by hand.
- The decision model becomes the fourth kind when jgwill/smcraft#32 lands. This spec asks nothing of it beyond a role.

### 3. Where the files sit

- **O1 (recommended):** flat, beside the spec, as RISE says today. The system is `<topic>.sysdf.json`. Each drawing is `<role>.<kind>.json`, so a folder listing reads as the list of roles.
- **O2:** a `drawings/` subfolder for a topic with many drawings. It keeps the folder short and breaks "a drawing sits beside the spec that cites it".

A repository's `rispecs/AGENTS.md` says which it uses. This repository takes O1 until a topic passes twelve drawings.

### 4. The prose cites elements

A spec cites a drawn element as `` `Role.Element` `` in its text (`lifecycle.awaiting_author`, `data.Decomposition`), or by address: `rise://<owner>/<repo>/rispecs/<topic>/<drawing>#<Element>`. The address form needs the `#<Element>` fragment added to the `rise://` grammar in `@miadi/reference-ui`.

### 5. The binding is checked

Added to `check_system`, reported as its other rules are:

| rule | finding | level |
|---|---|---|
| Y006 | `binding.spec` names a file that does not exist | error |
| Y007 | two members share a role, or a role is not kebab-case | error |
| B001 | the spec cites `Role.Element` and the member of that role has no such element | error |
| B002 | a member is cited nowhere in the bound spec | warning |
| B003 | a state, entity or decision of an executed member is named nowhere in the bound spec | warning |

B001 to B003 read the prose only for citations. They never judge what the prose means.

### 6. The export lands in the folder

- `generate_rispec` for a system takes `write: true` and writes `binding.rispec`. Without it, it answers as today.
- Its Creative Intent is read from the bound spec's intent section when the system has a binding, and from the PDE as today when it has none.
- It gains a Decisions section when a member is a decision model.
- The CLI gains `smcx rispec <system>`.
- The exported file says in its first line which commit of the drawings it was made from.

### 7. What the RISE text gains

A section **Model-driven specification** in Phase 3, with a paragraph in Phase 4 and in the Return:

1. The table of §I above: what the prose holds, what the drawings hold, which is trusted for what.
2. One system per topic, named from both sides (§1), with roles (§2).
3. The four drawing kinds, the fourth once it is released, each with the RISE section it backs: data, behaviour, a Creative Advancement Scenario (closing jgwill/llms-txt#44), a decision.
4. Descriptive and executed drawings (§2), and the consequence: when a drawing is executed, changing it changes the system, so it is changed in a circle with the people it serves.
5. In the Return: the check (§5) is run when either the prose or a drawing changes, and the exported rispec is made again.
6. In `llms-rispecs-layout.md`: the drawing files in the tree.

### 8. What this repository changes

- `rispecs/AGENTS.md` names the drawing files and the system as part of a topic folder.
- `@miadi/rispecs-builder` carries a topic's system render (`<topic>.sys.md`) into the compiled context, before the prose.
- The first three topics to be bound: `session-hooks-interpretation/` (has a system), `pde/` (has `06`'s proposed drawings and `07`'s ERD), `media-generation/` (Episode 578's ERD of the production workspace).

### 9. What an agent is handed when it takes up a topic

Added 2026-11-26. Guillaume, the same day: "if we were relating specifications and diagram to an actual episode, we have to take into account the binding that they have and what potential representation can we have inside of the medicine wheel that will enable us to actually ensure that the agent has actually all that it needs when we want to do something so it could be guided by that model."

The scenario `an-agent-takes-up-a-topic.sqdf.json` draws it. An agent session (`WorkSession` in the ERD) does not start from the code. It reads, in this order:

1. **The episode**, for the rispecs it holds (`episode.yaml` `rispecs:`, with `system`).
2. **The wheel**, for the capability the topic draws: its stage, what it achieves, and why the episode holds it (`Episode` → `Capability`, jgwill/Miadi#1044). Later also the system's own node (`SystemDocument` → `WheelNode`, jgwill/medicine-wheel#151).
3. **The prose**, for intent and for what a person decided, and the kin file.
4. **The system**, on the loom: members by role, `check_system`, the scenarios replayed.

Only then does it change anything. What it may change, and when, is the next section.

### 10. The life of a topic's model

`lifecycle.smdf.json` (role: lifecycle) draws it:

| state | what is true |
|---|---|
| `Specified` | the prose exists and has no drawings: a RISE 2.x folder |
| `Drawn` | the system and its drawings sit beside the spec, and `check_system` finds no error |
| `Bound` | the binding of §1 to §5 is checked (waits on jgwill/smcraft#35) |
| `InReview` | a person reviews the prose and the drawings on the canvas, in the episode's circle, and marks them (`Review`, jgwill/smcraft#30) |
| `Agreed` | the person decided: the model is the definition the work follows |
| `Implementing` | a session implements from the model, once a decision model allows it |
| `Implemented` | the system's scenarios replay to their end states on the new code |
| `Returned` | the Return reads what the code did and brings the drawings or the prose up to date, back to `Drawn` |

Two guards decide most of what follows:

- **`person_decided`**: a person agrees to the model. Code is written from a model a person reviewed, never from one an agent drew alone.
- **`implementation_allowed`**: a decision model member answers a fixed question (may this session implement now?) from the facts it is given, with a rule trace and a ledger line (`PolicyDecision`). The same facts give the same answer, which is what makes the policy deterministic (jgwill/smcraft#32, Episode 564, miadi-chronicle://564). Until the decision model is released, a person answers it each time.

### 11. Systems in relationship

A topic's system relies on other systems: this one relies on the loom's own system document, and a production workspace relies on its media generation. Today a system is never a member of another, and nothing names the relationship. The ERD proposes `SystemKin`: a system names its relatives in the kin vocabulary of the RISE text (came from, we rely on, relies on us, walks beside, holds a decision), from both sides. `check_system` could then follow a name across systems as it follows one across drawings.

## Decisions held for Guillaume

### D1 · The trusted side when prose and an executed drawing differ

This spec proposes: the drawing for names, structure and behaviour, the prose for intent. The alternative is that the prose always wins and a drawing is regenerated from it.

### D2 · Flat or `drawings/` (§3)

### D3 · Whether a decision model joins a system

It is Q3 of jgwill/smcraft#32 and is answered there. This spec only needs to know the answer.

### D4 · The `#<Element>` fragment in `rise://`

It changes a grammar other tools parse (`@miadi/reference-ui`, `@miadi/inquiry-weave/references`, the terminal's link handler).

### D5 · Who allows a session to implement

§10's `implementation_allowed`. Proposed: a decision model member, answering from a policy Guillaume writes and can revise, and a person each time until it exists. The alternative is a person each time, always.


## E — Exportation

- `spec-system-binding.sysdf.json`, beside this file, and its members: `spec-system-binding.erdf.json` (Topic, Specification, SystemDocument, Binding, Member, Element, Citation, Actor, RispecExport, CheckFinding, Decomposition, Episode, and since 2026-11-26 Capability, WheelNode, SystemKin, Review, PolicyDecision, WorkSession, Implementation), `lifecycle.smdf.json`, `an-agent-takes-up-a-topic.sqdf.json`. Each has its Mermaid render (`.mmd`), and `spec-system-binding.sys.md` renders the whole system.
- Order of work: the RISE text first (it names the rule), the loom second (it carries and checks it), this repository third (it uses it). Each step is its own issue.
- The host's installed RISE text is brought to the repository's version before any of this is read from `/etc/claude-code`.

### Acceptance checks

1. A system with `binding.spec` naming a missing file fails `check_system` with Y006.
2. Two members with the role `data` fail with Y007.
3. A spec that cites `lifecycle.awaiting_people` when the machine of role `lifecycle` has no such state fails with B001, naming the file and the line.
4. `generate_rispec` with `write: true` on the system of `session-hooks-interpretation/` writes `session-hooks-interpretation.rispec.md` there, and its first line names the commit.
5. A system with two ERDs and two machines replays its scenarios, and every finding names the member by role.
6. `llms-rise-framework.txt` has the Model-driven specification section, and `/etc/claude-code/llms-rise-framework.txt` carries the same version.
7. `miadi-rispecs-builder` output for a bound topic opens with the system's members by role.
8. This folder's system checks with 0 errors and 0 warnings, and `an-agent-takes-up-a-topic` replays to `Drawn` (done 2026-11-26).

### What follows, by repository

The order is the one of §E above, and each line is its own issue:

| repository | what it carries next | issue |
|---|---|---|
| jgwill/llms-txt | RISE 3.0.0: §7, then §9 and §10 as the rule an agent follows | jgwill/llms-txt#48, jgwill/llms-txt#49 |
| jgwill/smcraft (`@miadi/stateloom*`) | the binding, roles and checks; HTML export so an issue shows its drawing; the decision model as a member; marks held in a circle; a system that names its relatives (§11) | jgwill/smcraft#35, jgwill/smcraft#36, jgwill/smcraft#32, jgwill/smcraft#30 |
| jgwill/medicine-wheel | a capability names its system and a plugin is a capability kind; a system and a drawing ride `knowledge` nodes | jgwill/medicine-wheel#181, jgwill/medicine-wheel#151 |
| jgwill/Miadi | an episode holds a capability with why and stage; `rispecs/AGENTS.md` and `@miadi/rispecs-builder` read the system first (§8) | jgwill/Miadi#1044 |
| jgwill/miadi-orchestration-kit | a seat arriving in an episode reads in the order of §9, through its plugins' skills | |


## Related

- jgwill/llms-txt#44, jgwill/llms-txt#46, jgwill/llms-txt#47, jgwill/llms-txt#49 (RISE drawn as an ERD)
- jgwill/smcraft#36, jgwill/medicine-wheel#181, jgwill/medicine-wheel#151, jgwill/Miadi#1044
- Episode 564 (miadi-chronicle://564) for the decision model, Episode 568 (miadi-chronicle://568) for the capability registry, Episode 578 (miadi-chronicle://578) for a workspace drawn as one system
- jgwill/smcraft#32, jgwill/smcraft#33, jgwill/smcraft#30, jgwill/smcraft#27, jgwill/smcraft#10
- jgwill/Miadi#1085 and `rispecs/session-hooks-interpretation/`, the first topic folder here with a system
- `rispecs/pde/06-pde-observing-seat.rispec.md`, `rispecs/pde/07-pde-ceremony-in-circle.rispec.md`, `rispecs/miadi-rispecs-builder/`, `rispecs/stateloom-stage-embed/`
- Foundations: miadi-foundation://bounded-contexts-and-integration-contracts, miadi-foundation://knowledge-organization-archives-and-provenance, miadi-foundation://annotation-as-coordination, miadi-foundation://agent-harness-and-controlled-language
