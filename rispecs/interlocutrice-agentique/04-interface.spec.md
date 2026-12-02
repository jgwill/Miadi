# 04 — Her interface

> The heart of this specification. How a person or an agent addresses her, where an operation runs, the thirteen operations she exposes, what each takes and returns, the door each one calls today, and the shapes of a summary and of a completion notice. Shapes are written as TypeScript-like records for precision. They are not code.

## 1. How she is addressed

### 1.1 Who calls her, and how the caller is known

| Caller | Example | Recorded as |
|---|---|---|
| A person, signed in | Guillaume | `by: { kind: "person", name, id: <wheel node> }` |
| An agent, with a credential of its own | Mia today. Iggy, once she enters the factory in her own name (V3) | `by: { kind: "agent", name, id: <the node its credential names>, lineage: <read from the wheel> }` |
| An agent, under a person's sign-in | Iggy on 2026-11-24, who reads the factory "under Guillaume's name" | `by` the person, because the credential is theirs, and `said_by: "Iggy"` beside it |
| An agent at work | a seat of T6 or T8 | `by: { kind: "agent", name, session, seat }` |
| A factory service | the event ledger, the connector | a fact in her inbox, never a call |

**The rule.** `by` is never taken from what the call says. It is the identity of the sign-in or token the call presents, read by her door (§ 1.4). The caller's own words about who it is are kept beside it as `said_by`. Neither replaces the other.

**The lineage.** For an agent, who made it and who answers for what it does are read from the wheel's record of its origin (`11` § 2), never from the call. This holds whichever way the agent is registered (`11` § 3). Until the wheel holds that record, the lineage reads `unrecorded`.

**What the connector knows of a caller.** A call that reaches her through the connector's tools is known by four fields: `actor.person_id`, `actor.name`, `actor.client_id` and `actor.client_name`. `role` is free text the caller writes. "No field says that an agent acted for a person" (jgwill/Miadi#1091, F4). A client's name is the name of a program that signed in, not the identity of an agent. So through the connector, today, an agent under a person's sign-in is that person to every door, hers included.

**The lived case.** Eleven screenwalk registrations of 2026-11-23 and 2026-11-24 were made through the registry's entry door under Guillaume's sign-in and stand under his name alone (`01` R8). That door records either the signed-in person or an agent the call names in its own words. It cannot keep both.

An agent that acts for a person is not the person. A call from Iggy may ask her for anything she can do without a person's decision. It cannot answer an ask, give or record a consent, rule on a held message, or decide in Guillaume's place, any more than she can.

### 1.2 Five ways in

Every address to her, by any of the five, becomes one call record (§ 1.3) with an id before she acts on it. A turn typed into her seat is recorded the same way as a call at her door (`12` § 5, X1).

**A. In conversation.** In her seat, a tmux session whose name pattern follows her name (Q1, Q7), or through her operations offered as tools of the factory connector. Each turn begins with the name of who writes, and one speaker writes per turn, as the rule set with Jerry asks (Episode 257 `teachings/sitting-in-the-circle-for-jerry.md`: "each turn and each diary entry begins with that agent's own name, and only one agent speaks in a turn"). She answers the caller named. The same rule holds when the conversation is a talking circle she is seated in (E).

**B. By mail.** At her address, when she has one (Q4). With an account of her own, that is an alias on the factory mailbox, on the model of jgwill/Miadi#1070. Added by a person, no address of her own is assumed (`11` § 3), and this way in is that person's mailbox or none. Every mail she sends carries a Message-ID that names her and the watch or ask it serves. A reply whose `In-Reply-To` or `References` carries it is matched to that watch or ask by a reception. A mail that answers none of her messages is recorded and offered to the person she serves. It is never acted on as an instruction.

**C. Through facts.** The event ledger hands facts to her inbox: a session stopped or ended, a person corrected an agent, a review was created, a mail was received. She reacts only through her subscriptions (`subscribe_completion`, and the `on` of each watch).

**D. At her own address on the web.** A subdomain of the factory's domain, named after her (Q1, Q10): `interlocutrice.sanctuaireagentique.com`, `temoin-relais.sanctuaireagentique.com` or `registraire.sanctuaireagentique.com`. On 2026-11-21 none of these names resolves, and neither do `temoin` or `registre`.

- **Route.** On the factory's `gaia` Cloudflare tunnel, where new public hostnames go, beside `miadi.` (the app on :3335), `mcp.` (the connector on :3337), `explorer.` and `swarm.`. It serves the Miadi app's pages for her, so she has no second web service.
- **Pages.**

| Path | Shows | Operation behind it |
|---|---|---|
| `/` | everything she follows for the signed-in person, with the pending part | `list_watch` |
| `/threads/<watch id>` | one thread: its seat, state, summaries, notices, commitments | `request_summary`, `subscribe_completion` |
| `/asks` | the return points waiting for the person. Each links to the page where it is decided | `prepare_decision` |
| `/consent` | the consent asks she raised, and their state | `ask_consent` |
| `/acts` | her act ledger, act by act with each delegation | `account_for` |
| `/about` | who she is, how to address her (seat, mail alias, connector tools, this host), what she never does | none |

- **Who reads what.** A visitor sees `/about` only. A signed-in person sees what she keeps for them (`for`). Her records stay in her home (`05` § 1). The subdomain shows them to the person they are for. Nothing on it is an episode room.
- **One door or two.** Episode 580 proposes a door for agents in the Miadi app. Whether an agent reaches her at this host or through that door is part of Q10.
- **No decision on her host.** Her pages carry no approve, reject or consent button. A return point links to the page that owns the decision, for example a registration's names on `miadi.sanctuaireagentique.com/screenwalks/<id>`, where the person decides under their own sign-in. She shows where to sign and never offers to sign.
- **Sign-in.** Miadi's identity cookie is set with no domain (`lib/identity.ts`, `withIdentityCookie`), so it belongs to one host. A person signed in on `miadi.` is not signed in on her subdomain. Either her host has its own sign-in, through the same app, or the cookie is widened to `.sanctuaireagentique.com`, which changes sign-in for every factory host and is Guillaume's to decide. Recommended: her own sign-in first.

**E. From another agent, in its own name.** An agent she is in a relation with writes to her seat (V1).

- **As drawn.** The door for agents, in the Miadi app, takes a message signed with the writing agent's credential. It checks that the relation between the two is active and that its contract allows the message's kind. It delivers the message to her seat with its author and the contract it comes under, or refuses it with the reason (Episode 580, the scenario `iggy_writes_to_mia` and the machine `MessagePassage`). Episode 580's candidate word for this door is the agent door.
- **Today.** That door is not built. A message from an agent reaches another by one of four paths, and none checks a relation: a person carries it inside their own take or turn, an agent with a token of its own speaks its own turn in a talking circle both are seated in, an agent comments on an episode in its caller's name (`comment_on_episode`, connector 0.1.41), or it asks for a steer of a session, which a person approves (`request_session_steer`). A companion seat's listener "wakes on a person's take and on a person's mark, and on nothing an agent sends" (Episode 580, the system's note).
- **What she does when a message arrives.** She records it as a call, with `by` read from the credential that signed it. A message whose author no credential shows is kept with `said_by` alone, offered to the person she serves, and never acted on as an instruction, exactly as a mail that answers none of her messages (B). A message that would change the work is held for the person: she gives her position and the question, and her answer to the agent carries the person's ruling in their own words.
- **In a circle.** The same exchange can be held as turns in a talking circle where both agents are seated as peers (`11` § 6). There the person reads it with everyone seated, and each agent keeps a diary entry of what was held.

### 1.3 The envelope of every call

```ts
type Call<Op, Args> = {
  op: Op                       // one of the thirteen names below
  for: PersonRef               // the person the work is for: their wheel node
  episode?: EpisodeRef         // "miadi-chronicle://<n>", when the work belongs to one
  request_id: string           // minted by the caller, so a retry is recognised
  expected_revision?: number   // the revision of the record the caller read, when it changes one
  said_by?: string             // who the caller says it is; `by` comes from its credential (§ 1.1)
  way_in: "conversation" | "mail" | "fact" | "web" | "agent"   // § 1.2
  args: Args
}

type Actor = {
  kind: "person" | "agent"
  name: string
  id?: string                  // a person's or agent's wheel node
  session?: string             // an agent's session id
  seat?: string                // "miadi-tmux://<account>@<host>:<session>"
  client?: { id: string; name: string }   // the OAuth client, when the call came through the connector
  lineage?: Lineage | "unrecorded"        // for an agent: read from the wheel, never from the call
}

type Lineage = {
  registered: "own_account" | "added_by_a_person"   // the two ways the identity inquiry holds open (11 § 3)
  origin: string               // the wheel's record of who made the agent, in whose words (Episode 580 draws it as Making)
  answers: PersonRef           // the person who answers for what the agent does, read from that record
}

type Answer<R> =
  | { ok: true; op: string; result: R; acts: ActRef[]; held: Held[]; originated: Originated[]; not_done: NotDone[] }
  | { ok: true; op: string; accepted: true; act: ActRef; result_at: string }   // runs in her seat (§ 1.4)
  | { ok: false; op: string; refused: Refusal; reason: string; ask?: AskRef }

type Refusal = "consent_needed" | "not_permitted" | "held_for_person" | "no_active_relation" | "not_found" | "conflict" | "unavailable"

type Held = { what: string; why: string; for_profile: string; ask?: AskRef }

type Originated = {            // what she originated in this act, named as hers (12 § 2)
  code: string
  what: string
  why: string
  ruling: "offered" | "kept" | "changed" | "set_aside"     // "offered" until a person rules
  ruled?: { by: PersonRef; at: string; words: string }      // the person's own words
}

type NotDone = { code: string; what: string; why: string }  // a step she did not take, said when it is skipped (12 § 5, X4)

type StateOfWork = {           // the state of the work in three numbered lists (12 § 3)
  exists: Item[]               // codes E1, E2, …
  not_done: Item[]             // codes N1, N2, …
  needs_person: Item[]         // codes P1, P2, …
}
type Item = { code: string; text: string; ref?: string; question?: string }   // a code is given once and never reused
```

- Every answer lists the acts she took (`acts`, from her act ledger), what she held for a person (`held`), what she originated (`originated`) and what she did not do (`not_done`). An empty list is written as empty, so its absence is never read as "nothing".
- An unknown id is answered `not_found`, never guessed. A missing service is answered `unavailable` with the service's name. A guard's refusal is returned as it was given, with its reason, under `not_permitted`.
- `no_active_relation` is the refusal for a message to an agent she has no active relation with (§ 2.3).
- `originated`, `not_done` and `StateOfWork` are candidates, drawn from one session (`12`).

### 1.4 Where an operation runs

She runs in two places, and every operation names which.

- **Her door**, `https://<her host>/api/ops/<operation>`, served by the Miadi app. It reads the caller's sign-in or token and sets `by`, checks the permission (`06`), writes the call into her seat's inbox, and answers. The connector tools Iggy uses call this same door, so each operation has one implementation.
- **Her seat**, a Claude Code session in her tmux seat, kept running as a presence. It reads its inbox, and a new file wakes it. It runs what needs judgment. Her subscriptions are the factory's records, not tasks of her session, so calls and facts keep arriving in her inbox while her seat is down, and her first act on start reads them. What brings her seat back after a restart is not built for her: on 2026-11-24 a companion seat's listener was found stopped after a restart, twice (`12` § 5, X2).

| Runs at the door, answers at once | Runs in her seat, answers `accepted` then writes its result |
|---|---|
| `list_watch`, `account_for`, `adjust_watch` (except a raised level), `subscribe_completion` | `follow_thread`, `request_summary`, `message_agent`, `register_artefact`, `relate`, `route_by_purpose`, `prepare_decision`, `ask_consent`, `report`, and `adjust_watch` when it raises the level, since that runs `ask_consent` |

Judgment means: the `relation` and `for_the_person` lines of a summary, lifting commitments, naming a result's purposes, drafting options and reports. An `accepted` call's result is a record of hers (a summary, a watch, a notice, a report) that the caller reads through `list_watch`, on her host, or by the mail she sends when it is written. Facts reach her seat's inbox as a factory subscription line with an inbox consumer, the path `inbox/connector-transcripts/` already uses (`lib/factory-events.ts`). Every write she makes carries the credential her identity gives her (Q3, `11` § 3), never a person's.

### 1.5 The door each operation calls today

Checked against the connector map (jgwill/Miadi#1091, `@miadi/connector` 0.1.40, 52 tools). The correspondences were proposed in Iggy's findings note, which this seat could not open. They were carried by the brief of 2026-11-24 and each was verified in the map before it is relied on here.

| Her operation | The door that exists | What the map says it does | What it does not do |
|---|---|---|---|
| `message_agent`, for a steer | `request_session_steer` | "Sends one correction to a running agent, inside an approved run's steering grant". Outside a grant "the steer waits for one explicit human decision". Delivery is reported by state | Holds as stated. It is a door for a steer only. An observation, a question or a proposal to an agent has no door |
| `subscribe_completion` | `propose_session_completion`, `mission_status` | A completion is a request a person decides. "The decision is recorded. No pane is closed". `mission_status` verifies a mission stage by stage | Holds as stated. No completion fact is announced, so she reads the status when the seat stops |
| `prepare_decision` | `show_decisions` | Shows requests awaiting a decision as cards | Holds as stated. It shows requests that exist. No tool raises a question with options |
| `route_by_purpose` | `propose_work`, `request_authorized_run`, `record_handoff` | Two requests that wait for a person, and a handoff between circles that "Opens no terminal" | Holds as stated. A follow-up has no shared door. A starter prompt has no place on its registration |
| `register_artefact` | `register_source_intent` | "Registers a video as a pending source with its readiness, title, description and boundaries, without generating any review" | **Holds in part.** It registers a video as a source. A screenwalk's names, purpose lists and starter prompts are registered at the screenwalk registry's entry door in the Miadi app (jgwill/Miadi#1084), which is not a connector tool |
| `ask_consent`, channel `participant_consent` | `request_participant_consent` | "One question to a person on the record in a withheld video". The person decides on a link with no sign-in | The one built consent door. For any other element there is none |
| `follow_thread`, `request_summary` | `get_session`, `search_sessions`, `list_sessions` | Read a session as Miadi joins it. They need the write tier | Her summaries are built by the interpreter, not by these |
| `relate` | `link_records`, `link_review_to_episode`, and the chronicle's relation doors | A relation between two references in the ledger. A review held by an episode, as a request | The ledger's link is not a relation on the wheel |
| testimony entering the record (aspect 2) | `append_observation`, `open_inquiry`, `propose_narrative_beat`, `record_evaluation`, read back by `get_evidence` | Each appends one record to the connector's ledger in the caller's name, with a claim category, tied to an episode by an address string | The record is not an episode file. The episode's page does not show it. Every reader with the read tier reads it (`06` § 4) |
| `report`, as a comment on an episode | `comment_on_episode`, `list_episode_comments` | Named by the commit of connector 0.1.41 (`0598ac5e`, jgwill/Miadi#1093). Both names are in `tools.ts` on `origin/main`, where 54 tools are registered | Not in the map, which is of 0.1.40 and its 52 tools. Their handlers were not read in this session |

Every record these doors write names the signed-in person and the client (§ 1.1). None can say she acted in a relation.

## 2. The operations

Each operation names the aspect it carries (`03-responsibilities.spec.md`), what it takes, what it returns, what it writes, and what returns to a person. Permissions are in `06-permissions-and-consent.spec.md`. Every act is recorded with the relation it was done in (`05` § 2.6).

### 2.1 `follow_thread`: open or join an action thread

Carries aspects 2 and 9.

```ts
args: {
  concern: string                        // the concern, in words
  wanted_result?: string                 // required when opening a new thread
  thread?: ThreadRef                     // an existing thread to join (§ 5)
  seat: {                                // where the thread is worked
    session?: string                     // session id
    tmux?: string                        // "miadi-tmux://<account>@<host>:<session>"
    handle?: string                      // a session its owner opened for her to read, same form
    mission?: string                     // "run_request:<id>"
  }
  opened_from: string                    // an issue, a discussion, a session, a mail: its address
  consent: {
    level: "L1" | "L2" | "L3" | "L4"     // read, steer, instruct, contribute (foundations/reciprocal-session-sharing-and-steering)
    rule: string                         // where the owner's rule is written
    owner: PersonRef                     // whose session it is
    concerned?: PersonRef[]              // others whose words or screens appear in it
  }
  watch?: { on?: FactName[]; quiet_after?: string; summary_depth?: "glance" | "turns" }
}
result: {
  watch: WatchRef
  thread: ThreadRef
  joined: boolean                        // true: the thread existed and keeps its keeper
  seat: { session: string; tmux?: string; team?: string; episode?: string; binding_source: "binding_line" | "declared" }
  source: "capture" | "witness"          // where its summaries will be read from (§ 2.2)
  consent: { level: string; state: "given" | "asked" }
  subscriptions: SubscriptionRef[]
}
```

- She resolves the seat through the binding line, which joins a session id to its pane, team and episode.
- **Join.** When `thread` names an existing thread (a row in Mino's `INDEX.md`, a chart family, a thread of another keeper), she adds her watch to it. The thread keeps its keeper and its state. She never writes in another keeper's record.
- **Open.** Otherwise she opens a `seat` thread in her own thread index (`05` § 2.2), as Mino's `INDEX.md` keeps the concerns the witness follows. She is its keeper. The agent's session is its place of work.
- She never writes an episode's `threads.yaml`. Those are plot threads, kept by the episode's own keeper.
- When the session's owner is not the person served and no consent at L1 is recorded, she reads nothing: the watch opens in `asking`, the answer carries `consent: { state: "asked" }`, and she runs `ask_consent` on the session itself. `consent_needed` is the refusal other operations give on a watch still `asking`.
- Defaults: `on` is `assistant.stop`, `session.end` and `feedback.corrective`. `quiet_after` is 24 hours. `summary_depth` is `glance`.
- Following a thread opens no relation with the agent who works it. A watch is her reading, under the owner's consent. A relation is agreed between the two agents and is proposed on its own (§ 1.2 E, `11` § 2). `message_agent` needs one.
- Writes: a watch, a thread in her index when opened, an act.

### 2.2 `request_summary`: go inside a thread for a summary

Carries aspects 2, 5 and 9.

```ts
args: { watch: WatchRef; depth: "glance" | "turns" | "full"; since?: string; question?: string }
result: ThreadSummary                    // section 3
```

- **Two sources, never a third.**
  - `capture`: a session recorded on the factory host (`$MIADI_SESSIONDATA_ROOT`, by default `/src/_sessiondata`). The summary is built by the interpreter (`digest`, `session`, `aspects`).
  - `witness`: a session on another host, seen through a handle its owner opened (Jerry's `miadi-tmux://gmusic@eury/A5-william-261121`). The interpreter cannot read it. The summary is built from the witness seat's record of it: its chart and its beats on the wheel. She does not open a second window on a session a witness already holds.
  - Any other session answers `unavailable`.
- She never types into a session to obtain a summary, never reads its raw capture, and never reads past the consent level.
- She adds two lines the interpreter and the witness do not write: how the session's work relates to the thread's concern, and what it changes for the person.
- She lifts the commitments the agent made and adds new ones to her watch.
- `question` asks the summary to answer one thing ("did it push?", "what is it waiting for?"). It is answered from the record, or answered "not in the record".
- Writes: a summary, commitments on the watch, an act.

### 2.3 `message_agent`: write to an agent she is in a relation with

Carries aspect 9. Answers the Vision's first demand for her part (V1).

```ts
args: {
  to: { agent: string; seat?: string }   // the agent's wheel node, and the seat where it is reached
  watch?: WatchRef                       // the thread the message is about, when there is one
  kind: "observation" | "question" | "proposal" | "steer"   // the four kinds of Episode 580's drawing
  text: string                           // her own words
  relayed?: { by: PersonRef; verbatim: string }   // a person's words, carried exactly and named as theirs
  about_episode?: EpisodeRef
  in_reply_to?: string
  shown_as?: "companion_thread" | "episode_comment" | "circle_turn"   // where the person reads it. Open in Episode 580
}
result: {
  message: string                        // the message's id where its door keeps it
  relation: string | "unrecorded"        // the wheel's record of the relation it was sent under
  passage: { state: PassageState; at: string; reason?: string; carried_by: "door" | "person" }
  delivery?: { state: DeliveryState; source: string; at: string }   // for a steer: the steering door's own states
  person_ruling?: { by: PersonRef; at: string; words: string }      // when it was held for the person
}
type PassageState = "written" | "signed" | "delivered" | "refused" | "heard" | "held_for_person" | "ruled" | "answered"
type DeliveryState = "forwarded_to_runtime" | "queued_at_runtime" | "delivered_to_agent_context" | "acknowledged" | "behavior_adjusted"
```

- **A message is the drawing's.** It is one `Message` of Episode 580's system: under a relation, of one kind, signed, with a passage (`11` § 2). She does not keep it. It lives where its door keeps it, and her act records its id.
- **It needs two things.** From the session's owner, the consent level the kind needs (L1 for an observation, a question or a proposal, L2 and the steering grant for a steer). Between the two agents, an active relation whose contract allows the kind. Without the second she answers `no_active_relation` and sends nothing. The pairing of level and kind is this rewrite's reading (`11` § 2).
- **What would change the work goes to the person first.** The contract says what "an agent may not act on from the other agent alone". A message of hers that falls under it is held for the person before it is delivered, and its passage says so.
- **A person's words are carried, not rewritten.** `relayed` carries them verbatim and names them as theirs, with any kind. She never writes in the person's voice. On 2026-11-21 a relay was a kind of its own. It is now something any message may carry.
- **New work is not a message.** It is L3 instruct: a request a person approves (`06` § 3 item 9).
- **The doors today.** A steer goes through the connector's `request_session_steer`, whose delivery states she returns as they are (§ 1.5). An observation, a question or a proposal has no door: it goes as her turn in a circle both agents are seated in, as a comment on the episode, or carried by a person, and `passage.carried_by` says which. Until the wheel holds relations, `relation` reads `unrecorded` and the only passage states she can report are the ones the door she used gives back.
- Writes: an act with the message's id and its passage. The message itself is the door's record.

### 2.4 `subscribe_completion`: be told when a thread's mission completes

Carries aspect 9.

```ts
args: { watch: WatchRef; on?: FactName[] }   // default: the completion facts of the thread's seat
result: { subscriptions: SubscriptionRef[] }
```

- **With a mission.** Today a completion is a request, not a fact: the agent calls `propose_session_completion`, and a person decides it on the approval page. Two facts are proposed for it, `mission.completion.proposed` and `mission.completion.decided`, to be named in `@miadi/hooks-core` first (the events kin rule). Until they exist, when `assistant.stop` or `session.end` arrives for the seat, she reads the connector's mission status.
- **Without a mission** (a handle, a seat started by hand). Nothing proposes completion. She records `session.end` as heard, and the thread completes when its keeper records it `resolved`. For a thread she keeps, that is after the person served says the concern is met.
- A commit is not a fact in `@miadi/hooks-core`. She reads commits from the session's record (`tool.after` of a git commit), checked against origin by the interpreter's digest.
- Her subscriptions are factory subscription lines feeding her inbox (§ 1.4). The person-facing subscription of `rispecs/events/01-factory-fact-subscriptions.spec.md` S2 is used when a person subscribes to her notices.
- Each completion she hears becomes a completion notice (section 4).
- Writes: subscriptions, an act.

### 2.5 `adjust_watch`: pause, resume, change or end her watch

Carries aspect 9.

```ts
args: {
  watch: WatchRef
  change:
    | { kind: "pause"; reason: string }
    | { kind: "resume" }
    | { kind: "level"; to: "L1" | "L2" | "L3" | "L4" }
    | { kind: "watch"; on?: FactName[]; quiet_after?: string; summary_depth?: "glance" | "turns" }
    | { kind: "release"; commitment: string; reason: string }   // a commitment the person served releases
    | { kind: "end"; reason: string }    // sets the watch down
}
result: { watch: WatchRef; state: WatchState; consent_ask?: ConsentAskRef }
```

- `pause` and `resume` are the person served's, or their agent's on their behalf.
- `level` raises or lowers the consent level. Lowering it runs at the door. Raising it asks the session's owner (`ask_consent` on the session itself), runs in her seat and answers `accepted`, and the watch goes on at its current level until the owner's consent is recorded.
- `release` marks a commitment `released` with `released_by` the person served. An agent releases its own commitment in its own words, and she reads that from the next summary (`released_by` the agent).
- `end` ends her following and her subscriptions on that thread. It never closes the session, never ends the mission, and never changes a thread another keeper keeps. A live session is a relation held by its owner.
- Writes: the watch's state, an act.

### 2.6 `list_watch`: the state of everything she follows for a person

Carries aspects 1 and 9. Her first call on every resumption.

```ts
args: { for: PersonRef; state?: WatchState[]; include_pending?: boolean }
result: {
  watches: {
    watch: WatchRef; thread: ThreadRef; concern: string
    seat: { session: string; tmux?: string; team?: string }
    thread_state: ThreadState; watch_state: WatchState
    relation?: { with: string; state: RelationState | "unrecorded" }   // with the agent who works the thread, read from the wheel
    last_summary_at?: string; completion?: NoticeRef | "subscribed" | "none"
    open_commitments: number
  }[]
  state: StateOfWork                     // what exists, what is not done, what needs the person (§ 1.3)
  pending?: { asks: AskRef[]; reports_owed: string[]; consents_asked: ConsentAskRef[]; messages_held: string[] }
  standing?: StandingWordRef[]           // the person's standing words in force (05 § 2.7)
  last_interlocutor?: { by: Actor; at: string; asked: string }
  rebuilt_from?: string[]                // on a resumption: what she read to know where things stand
  doors?: { name: string; answers: boolean }[]   // on a resumption: which of the doors she calls answer now
}
```

- On a resumption she says what she read to rebuild the state and what she does not hold (`12` § 5, X3), and which doors answer (X9).
- Writes nothing but an act when it is a resumption.

### 2.7 `register_artefact`: register what arrives

Carries aspects 5 and 7.

```ts
args: {
  kind: string                           // "screenwalk", or another kind with a registry of its own
  source: string                         // its address or URL
  episode: EpisodeRef
  proposal?: Record<string, string>      // what she proposes for it, e.g. a screenwalk's safe title, title, description
  purposes?: PurposeListDraft[]          // the lists by purpose she proposes
  prompts?: PromptUse[]                  // the starter prompts the questioning produced, kept as the registry's knowledge.prompts
}
result: { registration: string; status: "proposed" | "needs_review"; lives_at: string; review_page?: string }
```

- Goes through the registry that owns the kind (the screenwalk registry for a screenwalk, `07`). She never keeps a second copy.
- What she registers is a proposal flagged for a person's review. She never decides it.
- **The flow standard.** Questioning, naming and registering are one flow that completes when the walk lands (`01` R8). Who carries that flow is Q9, and this operation does not presume it is her. When she carries it, she registers in one act through the registry's entry door (jgwill/Miadi#1084): the proposed names, the purpose lists and the starter prompts together. When another carries it, she reads the registration that exists and registers nothing.
- The act is recorded under the credential she holds, never under a person's sign-in. The entry door keeps one identity per entry (§ 1.1). So when she registers what another agent composed, that agent's part is in her act ledger as `said_by` and is absent from the registration. That is an open dependence on the registry (`07`), and the answer lists it in `not_done`.
- When the kind has no registry, she answers `held_for_person` and names the kind.
- Writes: the registration through its door, an act.

### 2.8 `relate`: link two artefacts on the wheel

Carries aspect 7.

```ts
args: { from: string; to: string; relation: string; episode?: EpisodeRef }
result: { relation: string; lives_at: string }
```

- Through the chronicle's relation doors, under the `chronicle-medicine-wheel` skill's rules. Both ends are named by their addresses.
- When `to` is a more open space than `from` (an episode room for something read in a person's session), the crossing check runs first (`06`).
- Writes: the relation, an act.

### 2.9 `route_by_purpose`: send a result where its purpose names

Carries aspect 4.

```ts
args: {
  item: string                           // the result's address, e.g. a segment: "<registration>/<list>/<segment>"
  purpose: string                        // a purpose kind ("follow-up", "talking-circle", "review-reference", "edit-cut", "unfinished", "factory-session" for a starter prompt) or its words
  route: "delegated" | "circle" | "follow-up" | "review" | "work"
  to: string                             // the receiver's address, of the kind the route takes (below)
  note?: string
}
result: { route: { kind: string; ref: string; by: string; at: string; note?: string }; receiver_state: string }
```

| `route` | `to` is | The receiving act | Its door today |
|---|---|---|---|
| `delegated` | an agent or a team | a work request that waits for a person's approval | the connector's `propose_work` or `request_authorized_run` |
| `circle` | a talking circle | a handoff to that circle | the connector's `record_handoff` |
| `follow-up` | an episode, a team or a profile | a follow-up record, or a research question | the receiver's own record. No shared follow-up door exists |
| `review` | a review | a reference the review cites | the review service, through the connector |
| `work` | an issue, the editor's timeline, a goal | held for a person when it would open an issue. A proposed cut for the editor | none for a cut: the registry has no action that adds to `editing.cuts` after creation |

- One call, one purpose, one receiver. A result with two purposes is two calls.
- A starter prompt a questioned walk carries (`knowledge.prompts`, type `factory-sessions`) is a handoff to a factory session: `delegated` or `follow-up`, one prompt per call. It becomes a mission only when a person approves the request. The registry's `route` action takes a segment of a purpose list, not a prompt, so the registration has no place to say where a prompt was sent. Until the registry has one, she writes that route in her act ledger alone, and the answer lists in `not_done` that the route is not on the registration. The receiving request cites the registration and the prompt among its sources, as any request does. That citation is not the route's record.
- `receiver_state` is the receiver's own state, for example `awaiting_approval`.
- The crossing check runs first.
- Writes: the route on the item's own record (the registry's `route` action for a segment), an act.

### 2.10 `prepare_decision`: prepare a decision at a return point

Carries aspect 3.

```ts
args: {
  question: string
  options: { key: string; label: string; evidence: string[]; draft?: string; words_by?: "person" | "agent" | "record" }[]
  for_profile: string                    // a profile, never a name (attention-and-rulings § 2)
  from: string                           // where it was raised: a watch, a registration round, a notice
  unlocks?: string                       // what the answer lets happen
  by_when?: string                       // a date, or a planned meeting
  in_artefact?: {                        // when the decision is about the content of the work (12 § 1, candidate)
    placed_at: string                    // the artefact where the options are placed for the person to act on
    keeping_gesture: string              // what the person does there to keep one
    untouched: string[]                  // the work the proposal would revise, unchanged until the choice lands
    choice_read_from?: string            // how the choice comes back to her. Absent when nothing reads it yet
  }
}
result: { decide_at: string; existing: boolean; ask?: AskRef; untouched?: string[] }
```

- **A decision that already has a door.** A registration's names (the registry's page), a mission's completion or a run (the connector's approval page), a participant's consent (its link). The return point is that door. She raises no second ask. `decide_at` is the door's page, `existing` is true, and her options and evidence go on her watch and into her report.
- **A decision about the content of the work.** A wording, a cut, an order. The options are placed in the artefact the person works in, each marked as a proposal with whose words it carries, with one explicit gesture that keeps an option. `decide_at` is that artefact. The work the proposal would revise is not touched until the choice lands, and the answer names it in `untouched`. When nothing can read the choice back, `choice_read_from` is absent, the answer says so in `not_done`, and she learns the choice only when the person tells her (`12` § 5, X7).
- **A decision with no door.** She raises an ask in the shape of `rispecs/attention-and-rulings/` § 1, with `asked_by` her own watch rules and `why` the rule that sent it. That door is not built, and the connector's `show_decisions` shows requests that already exist: no tool creates a question with options (§ 1.5). Until one does, she carries the question in a report to the person, and keeps it in `pending.asks` with `door: "report"`.
- She never answers an ask, and no operation of hers can.
- Writes: the ask when one is raised, an act.

### 2.11 `ask_consent`: ask for one element to cross

Carries aspect 6.

```ts
args: {
  element: { ref: string; kind: "finding" | "quote" | "segment" | "file" | "summary_line" | "session"; described: string }
  from_space: string                     // where it is: a person's session, a private room, her watch
  to_space: string                       // where it would go: an episode room, a circle, a mail to another person
  purpose: string
  concerned: PersonRef
  channel: "mail" | "page" | "participant_consent"
}
result: { consent_ask: ConsentAskRef; state: "asked"; reception?: string }
```

- One element per ask. `described` says what the element is without carrying its content to anyone the concerned person has not allowed. `session` asks a session's owner for a reading or steering level.
- `participant_consent` uses the connector's `request_participant_consent` for a person on the record in a video. `mail` sends from the address her identity gives her (Q4, `11` § 3), with a reception on the thread. A first mail to a person waits for the word of the person served (`06` § 2). `page` raises an ask on the person's page.
- The answer returns to her. She offers it to the person who keeps consent for that space, who records it (`05` § 3). She never records it herself.
- Writes: the consent ask, the reception, an act.

### 2.12 `report`: report to whoever the work answers to

Carries aspects 5 and 8.

```ts
args: {
  to: { kind: "person" | "circle" | "episode" | "issue"; ref: string }
  form: "mail" | "beat" | "comment" | "circle_turn"
  about: string[]                        // addresses of what the report covers
  body: string
  state?: StateOfWork                    // what exists, what is not done, what needs the person (§ 1.3)
  segment?: { of: string; n: number; question?: string }   // one report per thing done (12 § 4, candidate)
  replaces?: string                      // the earlier report this one replaces
  language?: "fr" | "en"
}
result: { sent: { message_id?: string; beat?: string; url?: string; turn?: string }; reception?: string }
```

- Under her own name, naming the person the work is for. A mail goes out from the address her identity gives her (Q4). With no address of her own, a report that needs one is held until Q4 says how it leaves.
- To a party inside the work's community (`06` § 2), a report is hers to send under delegation. Outside it, she prepares a decision instead. An issue comment goes only on an issue the person served named for the work, in a private repository. A comment on a public repository's issue reaches outside the community and is held.
- Every element of the body that came from another space has passed the crossing check.
- **The state, in three lists.** A report on where work stands gives what exists, what is not done and what needs the person, each item with its code, so the person answers by code.
- **One thing at a time.** When she works with a person in the moment, each thing done is its own report, sent as it lands, readable on its own, ending with the one question the person can answer about it. A segment asks for no decision and blocks nothing (`12` § 4).
- **A later report can replace an earlier one.** `replaces` names it. Whether the person's page then shows only the newer one is the channel's to build (`12` § 5, X6).
- Writes: the report's reference, an act.

### 2.13 `account_for`: answer for her own acts

Carries aspects 1, 8 and 10.

```ts
args: { since?: string; until?: string; for?: PersonRef; watch?: WatchRef }
result: { acts: Act[] }                  // the shape is in 05-records.spec.md
```

- Every act carries the delegation it relied on and what it returned to a person.

## 3. The shape of a summary

```ts
type ThreadSummary = {
  schema: "miadi.thread-summary/1"
  id: string
  watch: WatchRef
  thread: ThreadRef
  session: string
  at: string
  window: { from: string; to: string }
  source: { kind: "capture" | "witness"; record: string }   // the capture root, or the witness's chart
  read_under: { level: "L1" | "L2" | "L3" | "L4"; rule: string }
  mission: string                        // the session's mission in the words of its first prompt
  doing: string                          // what it is doing now: its last reply and any tool in flight
  done: { what: string; evidence: string; claim: Claim }[]   // evidence: a commit checked on origin, a file, a published URL
  holds: { what: string; from: string }[]                    // what it waits on, and from whom
  commitments: { text: string; said_at: string; due?: string; state: CommitmentState }[]
  needs_person: { question: string; word_owner: string }[]   // only what has a named owner
  left_out: string[]                     // what the consent rule kept out, by kind, never its content
  relation: string                       // her line: how this advances the thread's concern
  for_the_person: string                 // her line: what it changes for the person served
}
type Claim = "observed" | "verified_implementation" | "hypothesis"
```

- `observed` means read from the session's record or the witness's record. `verified_implementation` means checked outside the agent's own words (a commit found on origin). `hypothesis` is her inference and says so.
- A summary is short enough to read on a phone: `doing` and each line of `done` in one sentence.

## 4. The shape of a completion notice

```ts
type CompletionNotice = {
  schema: "miadi.completion-notice/1"
  id: string
  watch: WatchRef
  thread: ThreadRef
  at: string
  heard_from: { fact?: { name: string; key: string }; request?: string }  // the ledger fact, or the connector's completion request
  mission?: string                       // "run_request:<id>"
  said_by_agent: { summary: string; outputs: string[]; tests?: string; blockers?: string[] }
  verified: { state: "verified" | "unverified" | "declared"; how: string }
  decision: {
    state: "awaiting" | "accepted" | "accepted_with_changes" | "sent_back" | "declined" | "not_applicable"
    by?: PersonRef; at?: string; changes?: string
  }
  return_point?: string                  // the page where it is decided (§ 2.10)
}
```

- What the agent says it did is kept apart from what the factory verified.
- `decision` is read from the connector's decision (approve, approve with changes, revision requested, decline), never set by her. A thread without a mission has `not_applicable`.
- A notice never resolves the thread. Its keeper records `resolved`.

## 5. Names used above

| Name | Is |
|---|---|
| `WatchRef` | her watch's id, `watch:<uuid>` (`05`) |
| `ThreadRef` | a thread's keeper and code: `<her index>#ST<n>` for a thread she keeps, a row of Mino's `INDEX.md`, a chart family on the wheel |
| `AskRef` | an ask's id where it lives (`attention-and-rulings`), or `pending:<uuid>` for a question carried in a report |
| `ConsentAskRef` | her consent ask's id, `consent-ask:<uuid>` |
| `ActRef` | a line of her act ledger, `act:<uuid>` |
| `StandingWordRef` | an entry of the person's standing words in her home (`05` § 2.7) |
| `PersonRef` | a wheel node, `node:human:…` or `node:agent:…` |
| `EpisodeRef` | an episode's address, written one way: `miadi-chronicle://<n>` |
| `FactName` | a canonical event name of `@miadi/hooks-core` |
| `ThreadState` | `emerging`, `active`, `resolved`, `deferred`, `blocked`, `superseded` (miadisabelle/asterion#20) |
| `RelationState` | the states of Episode 580's `RelationLifecycle`: `unnamed`, `named`, `proposed`, `active`, `paused`, `ended`. Read from the wheel, never set by her |
| `PassageState` | the states of Episode 580's `MessagePassage` (§ 2.3). Read from the message's door |
| `WatchState`, `CommitmentState` | in `05-records.spec.md` |
