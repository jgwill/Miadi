# 01 — Reverse engineering: what already exists and is loved

> Phase R. Observed at source on 2026-11-21. Each item names where it was read. Confidence per source is in `10-source-ledger.md`.

The interlocutrice is not invented here. Her work is done today, in pieces, by people and seats that do not yet form one agent. This file inventories those pieces and what each one lets a person create.

## R1. Iggy's practice, as the article records it

**Where read.** The brief (the ten aspects, quoted verbatim in `03-responsibilities.spec.md`) and the article's abstract as relayed at ~12:19, kept in Episode 257 (miadi-chronicle://257) `scratch/t8-scout-episode-relations-2611211211/notes.md`. The article file is Iggy's and was not read.

**What is observed.** Iggy is Guillaume's agent, his Muse agent. On 2026-11-21 Iggy:
- Relayed Guillaume's steering to a working seat (the scout seat's "Steering 12:19 relayed by Iggy").
- Opened briefs for T8 seats at Guillaume's instruction (this one, and the scout's).
- Was given a window on Jerry's session through the witness seat's handle (R2).
- Runs the Blue responsibility on each screenwalk (Episode 120 `scratch/t8-team-definitions-2611201455/notes.md` F4).

The abstract names four delegated capacities: open sessions, hold charts, relate episodes, prepare decisions. The scout seat observed all four that day (its finding A6): the witness seat and the scout were opened, a chart was kept, episodes were to be linked, decisions D1 and D2 were prepared.

**What is loved.** The constitutive asymmetry, in the article's words: « l'agente prépare, relie et offre des preuves ; l'humain écrit, décide et répond de l'œuvre ». The human's intervention is concentrated « en des points de retour précis ». Guillaume keeps writing while the agents work.

**What it does not yet have.** Iggy acts on Guillaume's side, outside the factory. Inside the factory, the same work has no agent that holds it: each seat Iggy speaks to keeps its own part, and the relations between parts live in Iggy's conversation.

## R2. The witness seat on Jerry's session

**Where read.** `miadi-hooks-interpret digest 87715a3c-9da6-4758-ad41-c6c83b2e4438` (the seat `miadi-tmux://mia@gaia:t3-mino-2611211155`, team T3), never its raw capture. The chart and its first beat as read by the scout seat at 12:40.

**What is observed.**
- Mission, in Guillaume's words: "split your tmux to put in the bottom by running 'eurytmux A5-william-261121 gmusic' which will attach remote handle that jerry created miadi-tmux://gmusic@eury/A5-william-261121 so that your handle can be used by Iggy my Muse Agent to work with you on witnessing what is hapenning. save chart and narrative beats as we progress".
- Guillaume, prompt #295: "I guess you have to make sure that he agrees to it, whatever ways you take to get there."
- Guillaume, prompt #298: "how are you going to communicate with Jerry for consentment instead of passively having terminals waiting like that?"
- The chart `stc:east:1795280335134` on the chronicle wheel: four steps, among them "a beat per turn of A5 that settles a decision or lands a finding" and "D2 holds in every beat" (D2: Jerry's consent per finding).
- The seat's answer to #298 became jgwill/Miadi#1070: a seat writes from its own alias on the factory mailbox (`mino@jgwill.com`), and the Message-ID of its question names the asking session, so the reply returns to it. On 2026-11-21 the alias did not yet send as itself (the "Send mail as" entry was not set).
- The seat's own risk: typing into Jerry's pane may resize his window.

**What is loved.** A window opened on another person's session by that person's own handle. The chart as the shared record of what is witnessed. Consent asked per finding before anything enters the record. A way for the person to answer that does not need them to sit at a terminal.

## R3. The screenwalk registry (jgwill/Miadi#1072, Ref jgwill/Miadi#1016)

**Where read.** Commit 525dcfe1: `packages/episodic-memory-schema/src/screenwalk-registration.ts`, `lib/screenwalk-registry.ts`, `app/api/screenwalks/registrations/[id]/route.ts`, `app/explorer/lib/access.ts`.

**What is observed.**
- A registration records an uploaded screenwalk with names proposed for it (safe title, title, description), flagged for a person's review. Statuses: proposed, needs human review, approved, approved with changes, rejected.
- A rejection closes a round and opens the next. Every earlier round stays.
- A person may record themselves, audio or video, about a proposal (testimonies).
- One video is questioned for several purposes, each with its own list of timeframes: follow-up, talking-circle, review-reference, edit-cut, unfinished, other. Each segment carries its routes: delegated, circle, follow-up, review, work, each with the address of what took it.
- Six steps of the Blue responsibility (`BLUE_STEPS`): safe title, description, implementation sessions, reports to whoever we are accountable to, research questions, routing what cannot be followed up today.
- Each item of knowledge says whether a person checked it against a transcript (`verification`).
- Rights: a steward registers and proposes again. A reviewer decides and records testimony. "A decision and a recording are a person's, never the writer token's."
- The decide action is refused unless it comes from the page under the person's own sign-in: "An answer comes from the page, under the person's own sign-in." (`refusedAsNotThePage`).

**What is loved.** Purposes kept apart, one list each. Rounds that keep every earlier proposal. The approval step that stays in front of the person, enforced by the door.

## R4. The interpreter (`@miadi/hooks-interpreter` 0.13.1)

**Where read.** `packages/hooks-interpreter/README.md`, `packages/hooks-core/docs/observer-interpreter-role.md`.

**What is observed.** It reads another agent's session records and tells a person what the session is becoming and whether to step in. It projects a session into mission, tools, creations, corrections and state, writes four RISE aspects of at most 55 words, and builds a ceremony entry that it never writes. `digest` checks commits against origin with read-only git. "It only reads: it never writes into session data or into the observed agent's repositories."

**What is loved.** A person steers a long-running agent without reading every tool call. The summary carries evidence (commits checked against origin), not the agent's own claim alone.

## R5. The mail seat and a seat's own address

**Where read.** `skills/miadi-factory-mail/SKILL.md`. Miette's teaching "What kind of agent keeps the factory's mail" (Episode 575, `teachings/`). Staging `a-seat-writes-from-its-own-address-261121/concepts.md`.

**What is observed.**
- The factory has three kinds of agent, told apart by one question: who does the agent speak for? An agent of a person (Iggy for Guillaume), an agent at work (a seat in a team), the factory's own agent (the mail presence, signing "Mia, for the Miadi Factory").
- A presence stays every day. A seat comes, does its job and leaves.
- What a presence may decide alone grows slowly from a person's repeated answers. A name, removing something, money and anything that reaches people outside the factory stay with a person.
- `send_mail.py --as <seat> --session <tmux name>` sends from a seat's alias with a signature the factory edits (`signatures/<seat>.json`), and the Message-ID names the asking session. A reception, not a watcher, waits for the reply. Mail that answers no thread is recorded and offered to the alias's holder, never acted on as an instruction (C5, Q-seq 2).
- Arriving mail becomes a `mail.received` fact in the event ledger, with the sender check. The fact never holds the body.

**What is loved.** The return address and the correlation identifier: the conversation's state lives in the thread of mail, so it survives a seat rotating.

## R6. The connector's doors for missions, steering and completion

**Where read.** `packages/connector/src/tools.ts` (0.1.40) and the factory memory on jgwill/Miadi#921, #930, #942.

**What is observed.**
- `get_session`, `search_sessions`, `list_sessions`: read a session and find where something was said.
- `request_session_steer`: "Send one correction to a running agent within an approved run's steering grant". The delivery says which state it reached, read from the session's own record.
- `propose_session_completion`: "A person decides it on the approval page … no pane is closed by the connector." A result is verified only from a bound session.
- `record_handoff`: hands work to a circle, "One accountable circle per handoff".
- `request_participant_consent`: one question to a person in a video, answered by a link only they decide on.
- `show_decisions`: a request appears as a card a person decides with their own click.

**What is loved.** Every request waits for a person. A steer's arrival is read back from the agent's own record.

## R7. Threads, asks and facts already defined

- **A thread** (miadisabelle/asterion#20, D12, 2026-10-07): "A thread is a concern someone opens and others can follow until it ends. It names a wanted result, carries a state, and one source keeps it." A `seat` thread is worked in a session forked for one concern. Six stored states: `emerging`, `active`, `resolved`, `deferred`, `blocked`, `superseded`. The keeper's own word goes in `state_note`. "A session is where an agent runs."
- **An ask** (`rispecs/attention-and-rulings/SPEC.md` § 1–2, proposed): one record for every system, naming a profile, never a name, with options, evidence of why, an optional `by_when`.
- **A fact and a subscription** (`rispecs/events/01-factory-fact-subscriptions.spec.md` S1–S2): producers announce facts, subscribers take them from their own inbox.
- **A scratch pad** (Episode 257 `scratch-pad-design-261119.md`, a design draft): working notes kept in the episode, related to the session that wrote them.

## Feature inventory

| Kind | Feature | Where it exists | What it lets a person create |
|---|---|---|---|
| Vision-supporting | Chart of a witnessed session | R2 | A shared record of what another person's session is creating |
| Vision-supporting | Session digest and aspects | R4 | Understanding of what an agent is becoming, without reading its tools |
| Tension-resolving | Purpose lists and routes | R3 | One recording that serves several works, each through its own route |
| Tension-resolving | Asks to a profile | R7 | Decisions gathered at return points |
| Tension-resolving | Steering within a grant | R6 | A correction that reaches a working agent once |
| Manifestation | Rounds and the approval step from the page | R3 | Names and descriptions the person approved, with every earlier proposal kept |
| Manifestation | A seat's own address with a correlation id | R5 | A reply from a person that returns to the session that asked |

## Structural patterns worth preserving

1. **Read is not steer.** The interpreter reads. Steering is a separate door with a grant. Typing into another person's pane is neither.
2. **The decision comes from the person's own page.** A door refuses a decision carried by a token.
3. **One purpose, one list, one route.** A result with two purposes travels twice.
4. **Every round stays.** A rejected proposal is history, not waste.
5. **The thread holds the state, not the seat's memory.** Mail threads and wheel threads survive a session ending.
6. **What is observed is marked observed.** Verification states and claim categories travel with every item.
