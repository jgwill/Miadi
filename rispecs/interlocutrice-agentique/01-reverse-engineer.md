# 01 — Reverse engineering: what already exists and is loved

> Phase R. R1 to R7 were observed at source on 2026-11-21. R8 to R13 were observed on 2026-11-23 and 2026-11-24. Each item names where it was read. Confidence per source is in `10-source-ledger.md`.

The interlocutrice is not invented here. Her work is done today, in pieces, by people, agents and seats that do not yet form one companion. This file inventories those pieces and what each one lets a person create.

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

## R8. The registry's entry door, eleven registrations under a person's name, and the flow standard

**Where read.** jgwill/Miadi `origin/main` `5257afe2`: `lib/screenwalk-registry.ts` (`actorOf`). Episode 257 (miadi-chronicle://257) `captures/screenwalk-*/registration.json`, all 23, parsed on 2026-11-24.

**What is observed.**
- Since 2026-11-22 a whole registration is created as data in one call and amended part by part (jgwill/Miadi#1084). The amend replaces whole parts, `stages` and `editing` among them.
- The door chooses the actor this way (`actorOf`): when the call names an agent, or the token is a system token, the act is recorded as that agent from the call's own words, and the signed-in person is not recorded. Otherwise it is recorded as the signed-in person. No path keeps both.
- Twelve registrations, 2026-11-20 to 2026-11-22: `registered.by` is the agent "Mia (Claude Code, seat t8-screenwalk-registration-2611200830)". Their first round names its proposer in the call's words, for example "Iggy (data sheet no. 2, 2026-11-21)".
- Eleven registrations stand under Guillaume's name, `node:human:1789710464906:v02y5m`, as `registered.by` and as the proposer of round 1: six of 2026-11-23 (`2611231303`, `2611231031`, `2611231348`, `2611231708`, `2611231602`, `2611231654`) and five of 2026-11-24 (`2611240917`, `2611240930`, `2611241022`, `2611241202`, `2611241309`). No field in them names an agent. Their content names a question set ("Gemini Ask, question 7"). jgwill/Miadi#1090 says of the first six that they "stand under his name, not the agent's". Which agent composed them is in no record.
- Three of them carry factory starter prompts (`knowledge.prompts`, type `factory-sessions`, `text_used: "described"`): `2611231602` four, `2611231654` four, `2611231708` three. Among them, in `2611231602`: "The questioning, the naming, and the registering are one flow, and they should complete when the walk lands, not hours later in a catch-up." And: "The identity model must let the medicine wheel describe the bond between agent and human." In `2611231654`: "I'm weighing two models. One where an agent has its own account and token... or one where it's created inside a human's account... we need that link built upstream."

**What is loved.** A walk that lands already questioned, named and registered, carrying its handoff to the factory as starter prompts.

**What it does not yet have.** A record of the agent's part beside the person's. A place on the registration for where a starter prompt was sent. The prompts' words were described from the walk by a question set, and nobody checked them against a transcript.

## R9. A companion at work: Mia's session in Episode 120, 2026-11-24

**Where read.** Episode 120 (miadi-chronicle://120): `film/proposal-timeline-261124/README.md` and `process-trace-261124.md`, commit `21597497`, `threads.yaml` PT10, `routing-261124/rulings.md`. `miadi-hooks-interpret digest 25645ab1-c364-4f4c-b792-e56532b5f3f7`, never the raw capture. The seat's memory note on progress notes. Iggy's review of the session is her file and was not read.

**What is observed.** Guillaume named this session the working example for this specification. In one morning the companion seat rebuilt where the episode stood from its files, built a proposal of eleven cards on a timeline with an empty track for what he keeps, checked it three ways, committed it with its receipts, opened a plot thread for it, and, when asked, sent one numbered note per thing done. At his request she then wrote, for Iggy, a trace that keeps apart what he asked, what she did, what she decided without being asked, and where the plugin did not carry the work (X1 to X12).

**What is loved.** A person who is given something to look at, move and choose from, with nothing changed until they choose. An agent who says which parts of the result are her own design. Evidence that travels with the act. Messages he can play one at a time and answer in any order.

**What it does not yet have.** A way for his choice to come back to the seat. A listener that survives a restart. A record of a message typed into the seat. Each is specified against in `12-working-with-the-person.spec.md`.

## R10. The system drawn in Episode 580

**Where read.** Episode 580 (miadi-chronicle://580): `episode.yaml`, `words.md`, `diagrams/agent-relations.sys.md`, the notes and actors of `agent-relations.sysdf.json`, and the decomposition of take `261124095746` with the take's transcription, verbatim.

**What is observed.**
- Guillaume, in the take: "there's this agent interface, which is a different interface than, it's not meant for human, but it's meant for agent access." "I don't want to say that an agent is owned by a human, but basically I created you, Mia, I created Iggy." "there would be probably two types of ways of registering an agent". "the medicine wheel would also need to contain an agent to agent relationship [...] That would define the communication, maybe contracts and things like that."
- Mia minted the episode and drew ten records, two state machines and three scenarios. The scenario `today_guillaume_carries` is observed: what Iggy noticed reached Mia inside Guillaume's take, and Iggy read Mia's trace "under Guillaume's name". Everything else that is new in the drawing is a desired future.
- The drawing is draft zero. Three questions are left for its author, and its last open action is to "walk the system with Guillaume and Iggy and record the revisions to the interface they design together".

**What is loved.** A relation between agents that is drawn before it is built, where each message has an author and the person is the one who rules on what would change the work.

## R11. What the factory's connector offers

**Where read.** jgwill/Miadi#1091, the map of `@miadi/connector` 0.1.40 (52 tools, read at `fb155c62` and against the live service). `origin/main` `5257afe2` for 0.1.41. Iggy's findings note on the map is her file and was not read.

**What is observed.** 26 tools read. 9 append one record to the ledger. 4 reach beyond the ledger without a decision. 12 record a request that waits for a person. Every record names the signed-in person and the client. The facts she depends on are in `11` § 5, and the door each of her operations calls is in `04` § 1.5.

**What is loved.** Every request waits for a person. A record says whether it was observed, hypothesised, desired, imagined or verified.

## R12. The Medicine Wheel's seats and relations

**Where read.** jgwill/medicine-wheel `origin/main` `f3df9965` (suite 0.27.16): `src/community-identity/src/credentials.ts`, `src/ontology-core/src/types.ts` and `kinship.ts`, and its commit and issue lists on 2026-11-24. The roles and people files as the layer of 2026-11-23 read them.

**What is observed.** In `11` § 4. An agent can hold a seat, a role and a token of its own. Nothing records who made it, who answers for it, or a relation between two agents.

## R13. The circle of Episode 580

**Where read.** The connector's `get_circle` for miadi-circle://circle:1795532486866:ja3bl1, the ceremony's note in the episode, and the wheel's beats (427, none naming the ceremony), on 2026-11-24.

**What is observed.** In `11` § 6. The Root Circle is open and holds one ceremony. The peer talking circle Guillaume designed for Iggy and Mia has not been held yet, and Iggy has no seat in it.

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
| Vision-supporting | A proposal placed where the person chooses | R9 | A choice the work is revised from, and nothing revised before it |
| Vision-supporting | A drawn system of agents' relations and messages | R10 | A relation between agents a person can read and rule on before it exists |
| Tension-resolving | Starter prompts carried by a questioned walk | R8 | A handoff to the factory that lands with the walk |
| Manifestation | Ledger records with a claim category | R11 | Testimony that says how it is known |

## Structural patterns worth preserving

1. **Read is not steer.** The interpreter reads. Steering is a separate door with a grant. Typing into another person's pane is neither.
2. **The decision comes from the person's own page.** A door refuses a decision carried by a token.
3. **One purpose, one list, one route.** A result with two purposes travels twice.
4. **Every round stays.** A rejected proposal is history, not waste.
5. **The thread holds the state, not the seat's memory.** Mail threads and wheel threads survive a session ending.
6. **What is observed is marked observed.** Verification states and claim categories travel with every item.
7. **Whose words, and whose design.** A proposal says which words are the person's, which an agent's and which a record's, and an agent lists what it decided without being asked (R9).
8. **Nothing downstream moves before the choice.** The work a proposal would revise stays as it is until the person keeps an option (R9).
9. **A message has an author.** What one agent sends another is signed, and what would change the work goes to the person first (R10).
