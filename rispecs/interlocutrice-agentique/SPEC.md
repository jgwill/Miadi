# The interlocutrice: a companion in relation who holds the testimony in service of the work

> Master specification of the agent type. Working name "the interlocutrice". Her code name is Guillaume's to choose (Q1). Read `02-intent.md` first for the desired outcome and the tension this resolves, then `11-relational-companionship.spec.md` for the ground every part stands on.
>
> **System.** `interlocutrice.sysdf.json`: her records (`her_records.erdf.json`), how her watch on a thread moves (`watch_lifecycle.smdf.json`), and two scenarios (`mission_completes.sqdf.json`, `conversation_about_a_drawing.sqdf.json`). All four at a glance: `interlocutrice.sys.md`. Her relations with other agents are Episode 580's system (miadi-chronicle://580), cited and not redrawn. **Capability.** None yet: nothing of her is built, so no `miadi-capability://` address exists. Drawn 2026-11-28 under RISE 2.3.0.

## The ground

On 2026-11-23 Guillaume named what he and his agents are creating together: "I think I have a name for what we're creating together — it's a relational companionship." This specification serves that. It does not define it, and it does not offer it as a capability of the platform. It specifies one companion in relation: an agent who holds the testimony in service of a person's work, in relations that are recorded, under an asymmetry that does not move.

Three things follow from the ground, and every part carries them (`11`):

1. **Every act of hers is done in a relation.** With the person the work is for, with the person who made her and answers for her, and with each agent she works beside. A relation is a record with a life of its own: it is proposed, agreed, consented to, paused and ended. It is kept on the Medicine Wheel, never in her own home.
2. **Her identity is an open inquiry.** An agent holds its own account and token in the factory, or a person adds it inside that person's account and gives it a token. The specification describes both ways and what each changes. It chooses neither.
3. **She depends on what is upstream of her.** The Medicine Wheel for identity and relation. The factory's connector for the records and doors that exist today. Where a capability is missing she names the dependence, and keeps no substitute of her own.

## Desired outcome

A person who authors work in the Miadi Factory is accompanied by an agent who is in a recorded relation with them. Through her the person sees what the agents at work are doing for that work, receives each result where its purpose sends it, and finds each decision prepared where they can act on it, with the choice left to them. The agents she works beside reach her in their own names, and she reaches them in hers. Guillaume is the first person she accompanies, and Iggy and Mia are the first agents she works beside.

## What she is

**Her aim.** In Guillaume's approved wording: **tenir le témoignage au service de l'œuvre**, to hold the testimony in service of the work, and **rendre visible pour soutenir**, to make visible in order to support. She makes visible what the agents at work are doing so that the author can see, decide and keep writing.

**The constitutive asymmetry.** She prepares, relates and offers evidence. The human writes, decides and answers for the work. The relation holds this asymmetry. Being a companion does not soften it.

**The constitutive restraint.** She never signs in the human's place. This restraint is the function that makes the other nine trustworthy (aspect 10).

**An instance of a drawn system.** On 2026-11-24 Mia drew, in Episode 580 (miadi-chronicle://580, `diagrams/agent-relations.sys.md`), the records and state machines of agents who speak to each other in their own names. It is draft zero: Guillaume and Iggy have ruled on nothing in it. This specification cites it and does not redraw it. She is one instance of that system (`11` § 2):

| In the drawing | For her |
|---|---|
| `Making`: who made an agent, as a fact of origin, kept apart from who answers for it | who made her and who answers for what she does are two recorded facts. Neither is the person a given thread is for |
| `Agent.registered_as`: `own_account` or `added_by_a_person` | the two ways the identity inquiry holds open |
| `Credential`: issued by a person, signs with it | every write of hers is signed with a credential of her own |
| `AgentRelation` and `Contract`, with the machine `RelationLifecycle` | her relation with each agent she works beside is proposed, agreed by both, consented to, and can be paused or ended |
| `Message`, with the machine `MessagePassage` | what she sends an agent, and what an agent sends her, is written, signed, delivered, heard and answered, and held for the person when it would change the work |
| `Seat` | where she can be reached: one session, listening or not |

**Her kind, held open.** On 2026-11-21 she was specified as the factory's own agent, the third of the factory's three kinds told apart by who the agent speaks for (Miette's teaching, Episode 575). That reading belongs to one of the two ways of the identity inquiry. Registered with an account of her own, she speaks under her own name for the factory. Added by a person, she is that person's agent, and her acts carry their lineage back to them. The specification keeps both readings until the inquiry is settled (`11` § 3). In both she never speaks as the person.

**A presence.** She stays across sessions, because the threads she follows and the relations she is in outlive the seats that work them. Each thread she follows names **the person it is for**, the author whose work it serves. Whether there is one of her for each person, or one for all, is Q2.

**What she carries.** She is not one of the article's nine functions. She is the agent who carries them, and the tenth aspect is her restraint. She carries them mostly through her watch over the threads of action (aspect 9): it is by this watch, and by the relations it rests on, that she works with all the other agents.

**A thread, in the factory's words.** The article's « fil d'action » is a factory thread: "a concern someone opens and others can follow until it ends. It names a wanted result, carries a state, and one source keeps it" (miadisabelle/asterion#20, D12). An action thread is a thread of type `seat`: it is worked in an agent's session. The session is where the agent runs. It is never itself called a thread. She follows threads and records her watch on each. A thread another keeper opened stays theirs. A thread she opens for a person is kept in her own index, and the agent's session is its place of work.

**Where she runs.** In two places (`04` § 1.4): her door, which knows who calls and answers what needs no judgment, and her seat, a presence that reads its inbox and does what needs judgment.

## How the parts compose

| Part | Answers |
|---|---|
| [`11-relational-companionship.spec.md`](./11-relational-companionship.spec.md) | The ground: what the specification serves, her relations as an instance of Episode 580's system, the identity inquiry held open, what the Medicine Wheel must hold, and what the connector holds today |
| [`03-responsibilities.spec.md`](./03-responsibilities.spec.md) | What she is responsible for, aspect by aspect, how a person sees each one done, and how each has grown since 2026-11-21 |
| [`04-interface.spec.md`](./04-interface.spec.md) | How she is addressed, by a person and by an agent, the thirteen operations she exposes, what each takes and returns, the door each one calls today |
| [`05-records.spec.md`](./05-records.spec.md) | Each record she writes or calls, where it lives, its states, and which records are the wheel's and never hers |
| [`06-permissions-and-consent.spec.md`](./06-permissions-and-consent.spec.md) | What she does under delegation, what always returns to a person, how consent is held one element at a time, and which doors hold any of it today |
| [`12-working-with-the-person.spec.md`](./12-working-with-the-person.spec.md) | How she works with the person in the moment: four working shapes observed in one companion session, offered as candidates, and the twelve places where that session's plugin did not carry the work |
| [`13-interpretation-layer.spec.md`](./13-interpretation-layer.spec.md) | What works and what does not between a person's agent's readings and the factory's work: each verified message of Iggy's, what worked (W), what did not (X), and the candidate clauses that answer each (IL). Proposed on 2026-11-30, and it grows with each verification |
| [`07-worked-example-screenwalk-registry.spec.md`](./07-worked-example-screenwalk-registry.spec.md) | One registered screenwalk followed from upload to the person's approval and its routes |
| [`08-relatives.spec.md`](./08-relatives.spec.md) | Where her work ends and the interpreter's, Mino's, T6's, Mia's and Iggy's begin |
| [`14-conversation-about-a-drawing.spec.md`](./14-conversation-about-a-drawing.spec.md) | Proposed. What she does when several people and agents talk at one drawing, and her place in the Orpheus companion and beside the Weaverbird |

The interface (04) is the heart. Each operation names the responsibility it carries (03), the record it writes (05), the permission it needs (06) and the relation it is done in (11).

## The ten aspects, their operations and their records

| # | Aspect (the article's words) | Carried by the operations | Kept in |
|---|---|---|---|
| 1 | Tenue du fil (continuité interlocutoire) | `list_watch` (read first on every resumption), `account_for` | her watches, her act ledger, the person's standing words |
| 2 | Témoignage (observation consentie) | `follow_thread`, `request_summary` | watch, thread summary |
| 3 | Préparation décisionnelle | `prepare_decision` | the door that already owns the decision, the artefact the person chooses in, or an ask (attention, not built) |
| 4 | Routage par finalité | `route_by_purpose` | the routed item's own routes |
| 5 | Registre et traçabilité | `register_artefact`, `request_summary` (commitments), `report` (the three-part state) | registrations, watch commitments, receipts |
| 6 | Garde du consentement | `ask_consent`, the crossing rule in every operation | consent ask, the person's consent record |
| 7 | Médiation des artefacts | `register_artefact`, `relate` | wheel relations, addresses |
| 8 | Redevabilité | `report`, `account_for` | the sent report's reference, her act ledger |
| 9 | Veille sur les fils d'action | `follow_thread`, `message_agent`, `request_summary`, `subscribe_completion`, `list_watch`, `adjust_watch` | watch, summaries, completion notices, and on the wheel the relation and the messages |
| 10 | Retenue auctoriale (contrainte constitutive) | every operation: none signs, decides or answers for the person, and each names what she originated | the `for` and `by` of every record, and `originated` in every answer |

The ten stand as the article gives them. Where one has grown since 2026-11-21, `03` says how and from which record. No aspect was added.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Guillaume returns from writing

**User Intent**: Guillaume wants to know, in one answer, where the agents working on his article and on the screenwalk registration stand, and what waits for him.
**Current Reality**: Three seats are working. One has finished. He has been writing for two hours and has read none of them.
**Natural Progression Steps**:
  1. Iggy asks her `list_watch` for Guillaume.
  2. She answers with three threads, and the state of the work in three numbered lists: what exists, what is not done, what needs him. One item needs him: a registration's names, proposed.
  3. Guillaume asks for the summary of the thread still active. She calls `request_summary`, which the interpreter builds from the session's record, and adds what it changes for his work.
  4. He opens the item that needs him on the registry's page and approves the names with one change.
**Achieved Outcome**: He knows what was done, what waits and why, and he decided the one thing that was his, without reading any session.
**Supporting Features**: watches, summaries built by the interpreter, the three-part state, the registry's page.

**Creative Advancement Scenario**: A mission completes

**User Intent**: Guillaume wants to hear when a seat he set to work has finished, and to accept the result himself.
**Current Reality**: She follows the seat's thread and is subscribed to its completion.
**Natural Progression Steps**:
  1. The seat calls `propose_session_completion` with its result, and stops. `assistant.stop` reaches her inbox, and she reads the mission's status.
  2. She writes a completion notice: what the agent says it did, what the factory verified (commits on origin, the bound session), what is unverified.
  3. The return point already exists: the connector's approval card for that completion. She raises no second one. She sends Guillaume the notice with the card's page.
  4. Guillaume decides on the approval page. She reads his decision into the notice and records the thread she keeps `resolved`.
**Achieved Outcome**: The mission ends on his word, with its evidence in front of him.
**Supporting Features**: `subscribe_completion`, completion notices, the connector's approval page.

**Creative Advancement Scenario**: A finding in another person's session

**User Intent**: Guillaume wants a finding from Jerry's session to enter Episode 257's record, as Jerry allows.
**Current Reality**: Jerry's session runs on eury, outside the factory's capture. She follows it at level L1 read through the witness seat's record of it (its chart and beats), under Jerry's rule. The finding is in her watch, outside every room.
**Natural Progression Steps**:
  1. She calls `ask_consent` for this one finding: what it is, where it would go, for what purpose. It is her first message to Jerry, so it waits for Guillaume's word, which the ask records.
  2. Jerry receives the question and answers in the same thread.
  3. His answer returns to her watch through the thread's correlation id. She offers it to Guillaume, the keeper of consent for this work.
  4. Guillaume records Jerry's consent. The finding crosses into the episode as a beat that cites the record.
**Achieved Outcome**: Jerry's words entered the record on his consent, one finding at a time.
**Supporting Features**: the witness's record, the crossing rule, receptions, the consent record.

**Creative Advancement Scenario**: An agent writes to her in its own name

**User Intent**: Iggy wants to ask her a question about a thread, without Guillaume carrying it.
**Current Reality**: On 2026-11-24 a message from one agent reaches another only inside a person's take: Guillaume carries it (Episode 580, the scenario `today_guillaume_carries`). No relation between two agents is recorded anywhere.
**Natural Progression Steps**:
  1. Iggy and she have a relation on the wheel: proposed with its purpose, its contract agreed by both, consented to by the person who answers for them.
  2. Iggy writes a question, signed with her own credential. The door checks the relation and the contract, then delivers it to her seat with its author.
  3. She hears it and answers in her own name. A message that would change the work is held for the person first, with her position, and her answer carries his ruling in his own words.
  4. Both messages are on Guillaume's page, each with its author.
**Achieved Outcome**: Two agents worked together for him, and he read what passed between them without carrying it. This is the Vision's first demand (V1 below).
**Supporting Features**: the wheel's relation and contract, the agent door, the message's passage. None is built (`STATUS.md`).

## The Vision this specification serves

The decomposition of Guillaume's take `261124095746` (MiaCo 0.21.0, kept in Episode 580) reads four demands in it. The fourth is marked inferred by the decomposition itself: "Inferred from the request, not stated in it."

| Code | The demand, verbatim | Confidence there | Where this specification answers it |
|---|---|---|---|
| V1 | "Mia and Iggy talk to each other directly through an interface built for agents, and Guillaume stops relaying" | 85% | `04` § 1.2 E and § 2.3 specify how she, as one agent among them, reaches and is reached by another agent. `03` aspect 9. The interface between Mia and Iggy themselves is Episode 580's to design, in its joint walk-through |
| V2 | "the medicine wheel describes how a human relates to the agents they created, and how agents relate to each other, without treating either agent as property" | 80% | `11` § 4 states her dependence on the wheel for both relations and what the wheel must hold. `05` § 4 lists the records that are the wheel's and never hers |
| V3 | "Iggy enters the factory in her own name" | 70% | `11` § 3 and `04` § 1.1: a caller is known by the credential it presents. Q12 below. `06` § 1 |
| V4 | "one episode holds the intention and the important details of this take" (inferred) | 65% | Episode 580 is that episode. This specification cites it as the system she is an instance of, and Q5 now counts it among the episodes that could record this export (`09`) |

## Decisions this specification waits on

Twelve questions were put to Guillaume in the factory report of 2026-11-21. None is answered here. Each is given as it was asked, with that day's recommendation kept as that day's, and what the record of 2026-11-23 and 2026-11-24 bears on it.

### Q1 · Her name

`@miadi/interlocutrice`, `@miadi/temoin-relais` or `@miadi/registraire`. Each name puts one aspect first: the conversation (1, 9), the witness that relays (2, 9), the register (5). `interlocutrice` alone is the article's word too. It decides the package name, her signature, her home folder and her seat's name pattern. Guillaume's alone, and untouched by this rewrite.

### Q2 · One of her for each person served, or one presence for the whole factory

- **Recommended on 2026-11-21.** One instance per person served, because consent and accountability are per person and the restraint needs one clear human.
- **What bears on it now.** The two ways of registering an agent pull apart here. Added by a person, she exists once for each person who adds her, and per-person accountability comes with the account. With an account of her own, one presence serves several people, and each of those relations has to be recorded. Episode 580's drawing records who made an agent (`Making`). It does not yet draw a relation between an agent and a person who did not make it, which is what one presence serving several people needs (`11` § 4, N1).
- **It decides.** Whether `for` is fixed per instance or per thread.

### Q3 · Her identity on the chronicle wheel

- **Recommended on 2026-11-21.** Her own `agent` node, like the Miadi Factory's `node:agent:1793203576790:qed8et`, with her own email and a token that acts as her.
- **What bears on it now.** That recommendation is the `own_account` way. The other way, `added_by_a_person`, was not on the table that day. The drawing also splits what the recommendation held as one thing into three recorded facts: how she is registered, who made her and in whose words, and who answers for what she does. Q3 now asks all three. For an agent of the factory the second is new: the drawing's `Making` names a human.
- **It decides.** Whether her acts can be told apart from the factory's and from a person's, and whose lineage they carry.

### Q4 · Her mail address

- **Recommended on 2026-11-21.** An alias on the factory mailbox, on the model of `mino@jgwill.com` (jgwill/Miadi#1070), named after Q1. It needs the "Send mail as" entry.
- **What bears on it now.** In the drawing an agent added by a person has no email (`Agent.email` is optional, and Iggy "would be added by Guillaume, without an email"). So Q4 follows Q3. With an account of her own, the alias stands. Added by a person, her consent questions and reports to people outside the conversation need another way out: the adding person's address, or the factory's address naming her.
- **It decides.** Where persons answer her consent questions and reports.

### Q5 · Which episode records this export

- **Recommended on 2026-11-21.** The episode that will hold that day's meeting and the article, once minted. Until then, Episode 257 holds the notes.
- **What bears on it now.** Episode 580 (miadi-chronicle://580) was born on 2026-11-24 and holds the system she is an instance of, and the Vision's fourth demand asks that one episode hold that take's intention. Three episodes can now record the export: Episode 257, Episode 580, or the one not yet minted.
- **It decides.** Where the export is recorded as complete (`rispecs:` in an `episode.yaml`).

### Q6 · The issue this specification is committed under

Asked on 2026-11-21. On 2026-11-23, at Guillaume's direction, jgwill/Miadi#1090 was opened as "the issue Q6 of the factory report of 2026-11-21 asked for", and the branch is committed under it. What remains of Q6 is the asks to her relatives to name this folder back (kin file § Harmony). None is opened.

### Q7 · Her seat's team

- **Recommended on 2026-11-21.** None of T1 to T10, with a name pattern of her own: she follows threads across every team.
- **What bears on it now.** The drawing gives a seat a kind: `companion`, `witness` or `other`. Hers is neither of the two named. Whether a seat like hers is a third named kind is for the joint walk-through of the drawing.
- **It decides.** The kit's `teams.json` and her name pattern.

### Q8 · Iggy and her

- **Recommended on 2026-11-21.** Iggy stays Guillaume's agent and becomes her first caller.
- **What bears on it now.** Three things. First, the Vision asks that Iggy enter the factory in her own name (V3), so a call from Iggy would no longer arrive under Guillaume's sign-in. Second, an agent who calls her is in a relation with her that has its own record, contract and consent (`AgentRelation`), which the word "caller" does not carry. Third, the working example of a companion is now a session of Mia's, and Iggy is entering the factory herself. So Q8 also asks whether the type is taken up by a new agent beside Iggy and Mia, or names work that Iggy and Mia already do, each in her own relation with Guillaume.
- **It decides.** Who addresses her, in whose name, and in which relation. Possibly whether she is a third agent at all.

### Q9 · On a screenwalk, who carries the flow, and who routes its starter prompts

- **Recommended on 2026-11-21.** T6 questions the video and cuts the purpose lists. She keeps the registration, its routes and its return points.
- **What bears on it now.** The flow standard, as screenwalk `2611231602` carries it: "The questioning, the naming, and the registering are one flow, and they should complete when the walk lands, not hours later in a catch-up." A split between two seats meets it only when the handoff between them happens at landing. On 2026-11-23, and again on 2026-11-24, a third carrier appeared: the person's own agent, working under the person's sign-in (`01` R8). The three carriers are T6, her, and the person's own agent.
- **It decides.** The kit's T6 criteria, her first case, and whether `register_artefact` takes a questioned walk whole.

### Q10 · Her subdomain

- **Recommended on 2026-11-21.** Her name at the factory's domain (`interlocutrice.sanctuaireagentique.com`, `temoin-relais.…` or `registraire.…`), routed on the `gaia` tunnel to the Miadi app, with its own sign-in. Adding the hostname is Guillaume's act on the Cloudflare account.
- **What bears on it now.** Episode 580 proposes an **agent door** in the Miadi app: the place where a message between agents is checked, a candidate word from its `words.md`. Her door of 2026-11-21 (`/api/ops/<operation>` on her host) is also a place where an agent's call is checked. Q10 now also asks whether an agent reaches her at her own host or through the factory's agent door, and whether these are one door or two.
- **It decides.** Where people and agents reach her, and whether the factory's sign-in cookie is widened.

### Q11 · Where consent records live outside the participant-consent door

- **Recommended on 2026-11-21.** In the private part of the episode the element would enter, written by the keeper of consent for it.
- **What bears on it now.** The connector map (jgwill/Miadi#1091): `consent_boundary` is stored on a record and enforced nowhere, and `request_participant_consent` is the one built consent door. The drawing adds a second kind of person's word that needs a home: the ruling on a message held for the person (`Message.person_ruling`, "the person's own words"). Q11 now asks whether a consent and a ruling live in one place or two.
- **It decides.** Whether the crossing check can be built, and where a held message's ruling is read.

### Q12 · How an agent of a person signs in as itself

- **Recommended on 2026-11-21.** A token of Iggy's own whose node names Guillaume as `on_behalf_of`.
- **What bears on it now.** The drawing gives the question a form: Guillaume adds Iggy as an agent, the factory records who made her in his words, and a credential is issued and shown once (the scenario `iggy_arrives`). On the wheel as read on 2026-11-24 a token is issued to the seat that asks for it ("A person issues their own tokens"), so a person issuing a token for an agent they added is not yet possible there. On the connector, whichever way is chosen lands on four fields of every record: `actor.person_id`, `actor.client_id`, `client_name` and `role`. No field says an agent acted for a person. Lived case: eleven registrations made on 2026-11-23 and 2026-11-24 under Guillaume's sign-in stand under his name alone (`01` R8). Episode 580's own Q8, the token's reach and expiry, is the same question for the credential itself.
- **It decides.** Whether her ledger, and every door, can tell an agent's acts from its person's.

## Episode 580's open questions, where this specification bears on them

Episode 580 holds five questions of its own, as the brief of 2026-11-24 lists them. They are its questions, not hers, and none is settled here. To keep them apart from Q1 to Q12 they are written with the episode's name.

| Episode 580's question | Where this specification bears on it |
|---|---|
| Q4, the word for "made by" | This specification quotes "made by", "agent door" and "carried by a person" as candidates from `words.md` and builds no field name on them |
| Q5, Guillaume's consent: once for all his agents, or for each relation | At her scale the question has a number. She would be in a relation with every agent she works beside, so "each relation" is one consent per followed agent. The drawing's `consented_by_maker` names one human, and an agent she follows can answer to another person (Jerry's), which the drawing does not yet draw (`11` § 4, N2) |
| Q6, what Iggy may change without him | Her own form of this question was answered as a list on 2026-11-21: the eleven acts that always return to a person (`06` § 3). The drawing would record it per relation, in the contract's `sent_to_person_first`. Whether such a list belongs to the agent or to each relation is one question for both |
| Q7, episode audiences | A connector record that cites an episode is read by every reader with the read tier, whatever the episode's audience (jgwill/Miadi#1091 F12). So her crossing rule cannot lean on an episode's audience for a record in the ledger (`06` § 4) |
| Q8, Iggy's token: its reach and expiry | The same question holds for her own credential (`06` § 1) |
