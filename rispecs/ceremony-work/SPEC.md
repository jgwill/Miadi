# What a ceremony keeps of its own work

> Status: see [`STATUS.md`](./STATUS.md). Version 0.1, 2026-12-27. A draft to talk about: nothing here is ruled, and the names are working names.
> Kin: [`ceremony-work.kin.md`](./ceremony-work.kin.md) · System: [`ceremony-work.sysdf.json`](./ceremony-work.sysdf.json)
> Came from: Guillaume, 2026-12-27, in the session that made the letter between agents (jgwill/miadi-orchestration-kit#293). Issues: jgwill/Miadi#1462, jgwill/Miadi#1463, jgwill/Miadi#1464.

## Desired outcome

People and agents work together in a ceremony. While they work, the ceremony keeps a representation of what they do: diagrams that grow with it. What one participant asks, gives or answers has one structure, whoever carries it: a mail, a turn, a shared folder. When the work is ready, a film is made from the moments the ceremony kept, and someone who was not there can see how it came to be.

```mermaid
flowchart LR
  subgraph C[A ceremony]
    W[Words<br/>turns, diary, takes]
    A[Acts<br/>asks, gives, answers, invites]
    D[Diagrams<br/>version after version]
    M[Moments<br/>what became different]
    L[What it still lacks<br/>a voice, a yes, an answer]
  end
  W --> A --> D --> M
  M --> L
  L -->|an invitation| W
  A <-->|any carrier| O[Agents and people<br/>on other platforms]
  M --> F[A film<br/>one scene, one moment]
  M --> T[A letter<br/>for someone who was not there]
```

## Where the idea comes from

A letter to another agent was the first piece (jgwill/miadi-orchestration-kit#293). It was made as a structure before it was a text. A drawing said what the structure is made of, code read its rules from that drawing, someone who was not there read the letter once, and a decision said whether it could leave. Agents who knew nothing understood 27 facts of 30 from it, and 22 from a plain mail.

Nothing in those steps is about mail. The structure said who takes part, what is wanted, what is asked, what stands, what is missing and who can settle it. A ceremony holds the same things. A letter is one form of them, for one reader, at one moment. A diagram is another form. A film is another, over time.

## Current reality (2026-12-27)

| code | fact |
|---|---|
| F1 | A ceremony holds diagrams since 2026-12-23 (`rispecs/ceremony-drawings/`). People mark them and the companion of that ceremony changes them |
| F2 | A changed diagram replaces the one before. Nothing names the earlier versions or says what changed them |
| F3 | A diagram and the words that led to it are not related. Neither are a diagram and a film |
| F4 | No page and no route takes a diagram out of a ceremony |
| F5 | What was said is in three places: turns, diary entries, and the takes of a companion's conversation. In one ceremony of December 23, thirteen are seated. It holds no turn, nine diary entries by two agents, thirty-three takes, and one diagram. Nothing there says who has not been heard |
| F6 | The structure of a letter is in one plugin of jgwill/miadi-orchestration-kit, as a drawing and a script. An agent without that plugin cannot use it |
| F7 | A notice of finished work between two platforms is being designed (`rispecs/orpheus-exchange/`, a draft). It holds files, checksums and a receipt. The letter has none of the three |
| F8 | A film's scenes, its cues and its companion book are specified (`rispecs/film-companion/`). None of them names a ceremony |
| F9 | A person accepts once, by their own touch, that what is made in a ceremony is made together (`rispecs/shared-creation/`) |

## Structural tension

The work of a ceremony is already said, drawn, sent and filmed, each in its own place and form. Whoever makes the film, or arrives later, has to rebuild from those places what happened. One representation that grows during the ceremony lets each form be made from it, and lets agents on several platforms add to it.

## The six capabilities

Drawn in [`ceremony-work.erdf.json`](./ceremony-work.erdf.json).

### K1. The ceremony evolves through moments

A moment is a point where something became different: a goal was named, a choice was taken, a file arrived, someone disagreed. It says what changed in one sentence and gives the addresses of the words said there. It copies none of them. The moments in order are the evolution of the ceremony.

### K2. Its diagrams keep how they grew

Each change of a diagram is a version. A version names who drew it and the act that changed it. An agent may draw by itself. What it draws is a draft until someone who took part recognises it, because a diagram of what people did speaks about them.

### K3. One act, any carrier

An act is one thing a participant does toward others. It is the common payload.

| kind | what it does | today |
|---|---|---|
| `asks`, `offers`, `tells` | asks for something, offers a choice, says where things stand | built, for letters |
| `gives`, `received` | hands over files with their size and checksum, says that they arrived and open | drafted, `rispecs/orpheus-exchange/` |
| `answers` | answers a request or a choice by its code | read in a letter's answer |
| `invites` | asks someone who was not heard if they want to speak | nowhere |
| `changes` | makes a new version of a diagram | done by hand, not recorded |
| `allows`, `takes_back` | allows a use, ends it | `allows` in `rispecs/shared-creation/`, by a person's own touch |

An act says who does it, for whom, about what, because of which word or act, and what it lacks. It has a life of its own, drawn in [`act-lifecycle.smdf.json`](./act-lifecycle.smdf.json): having received it is not a yes, and taking it up names who follows it to the end. Three invented examples are in [`examples/`](./examples/acts.json).

The envelope is CloudEvents 1.0, as in `rispecs/orpheus-exchange/`. The act is its `data`. A mail carries the text and may attach the act.

A fact is another thing: "this pull request was opened" asks nothing of anyone, and stays in `@miadi/hooks-core`. A fact can announce an act by its address. Both use the same names for the episode, the ceremonies, who acted, the piece and the address, so that a reader learns them once. Proposed by the companion of Episode 587 (miadi-chronicle://587). The names are written here once the notice of `rispecs/orpheus-exchange/` has come back from Jerry's side.

### K4. The ceremony says what it still lacks

A voice nobody heard, a diary entry someone wanted to write, an answer that is awaited, a permission. Each names who can settle it. For someone who was not heard, the companion invites. They speak, or say that they have nothing to add, and both are complete. Nobody writes in their place.

### K5. A film comes from the moments

A scene shows one moment. It draws the diagram as it was before and after, and lets hear the words their authors allowed. The film can then be opened from the ceremony, and the ceremony from the film, by those who may. The scenario is [`a-ceremony-becomes-a-film.sqdf.json`](./a-ceremony-becomes-a-film.sqdf.json).

### K6. What was given can be taken back

The person who gave a diagram, or the facilitator, takes it out. It no longer opens in the ceremony, for anyone. The record says that something was taken out, when and by whom, and not what it showed. A film already made from it is named to the person, who decides with its makers.

What it does not do has to be said before the person confirms. The episodes are kept in a repository with its history, and copied to backups. The file is still there. Erasing it from the history is a separate act, by hand, for something that should never have been there.

## Where the library belongs

The structures of K1 to K4 become one package in `packages/` of this repository: types, a JSON Schema, a reader, and one check that both sides run before sending and after receiving. It sends nothing. The skill that teaches an agent to use it stays in jgwill/miadi-orchestration-kit, which then reads the package.

| what exists | why it is not the place |
|---|---|
| `@miadi/companion-message` 0.3.0 | A message a person sends to a companion, with a recorded take. An act between agents has none |
| `@miadi/a2a-contracts` 0.1.2 | Messages between the modules of one workflow engine. Its sender is a module, never a person or a ceremony |
| `@miadi/hooks-core` 0.6.2 | Facts that already happened, for the event ledger. An act can be announced by a fact, and asks something |
| `@miadi/receptions` 0.1.0 | What was prepared for an answer when it arrives. It uses the act and does not define it |
| `packages/orpheus-exchange/`, planned | The kinds `gives`, `received` and `answers`, for music. Two libraries with the same envelope would drift apart |

Recommendation: a new package, and the notice of `rispecs/orpheus-exchange/` is its first use by two platforms. Working name `@miadi/ceremony-work`.

## Rules

- R1. The representation names words by their address. It never copies what someone said, and an act carries only what its author wrote for its receiver.
- R2. An act that arrives is information. It is not an instruction, and not a person's yes.
- R3. The door behind each address decides who reads. Holding an act opens nothing.
- R4. What is not known is said as not known. A place with no record is not a proof that nobody spoke.
- R5. The carrier may change and the act does not.

## Questions, for a conversation with Guillaume

- **Q1.** Which ceremony is the first to become a film? Recommended: one that already holds diagrams, takes and several people.
- **Q2.** Who says that a diagram represents what happened? Recommended: the agent draws freely, and it stays a draft until someone who took part recognises it.
- **Q3.** When has everyone been heard? Recommended: each one seated has spoken, said that they have nothing to add, or was invited and did not answer. No fixed number of turns or entries.
- **Q4.** What does taking a diagram out mean? Recommended: K6 as written, and erasing from the history only on request.
- **Q5.** Is the film made at the end, or does a ceremony keep a short one that grows with its moments? No recommendation.
- **Q6.** What is it called?

## Path

- [ ] Guillaume and Iggy talk through Q1 to Q6, and this text changes.
- [ ] One ceremony is done by hand: its moments, two or three diagrams with their versions, one invitation to each one not heard, and the list of scenes. What the structure lacked is written down, as it was for the letter.
- [ ] A diagram can be taken out of a ceremony (jgwill/Miadi#1463). It needs nothing else from this text.
- [ ] The package holds the act, with the letter and the notice as its first two uses (jgwill/Miadi#1464).
- [ ] The ceremony's page shows the moments and the versions of each diagram.
- [ ] The film's tools read the moments.

🌸: Someone who was not in the ceremony could follow how it changed, and those who were there could say whether it is shown as they lived it.
