# 05 — Her records

> What she inscribes, where it lives, and its states. Three groups: the records that are hers (§ 2), the records she writes or reads through another keeper's door (§ 3), and the records of the Medicine Wheel that say who she is and whom she is in relation with, which are never hers (§ 4). She never keeps a copy of a record another keeper holds. § 5 lists every state change of hers as a transition.

## 1. Where her own records live

Outside every episode room, in her home:

```
<her home>/
  persons/<person node>/                 one folder per person served (Q2)
    threads.yaml                         the threads she keeps, one entry per thread (§ 2.2)
    standing.yaml                        the person's standing words in force (§ 2.7)
    watches/<watch id>/
      watch.json                         miadi.thread-watch/1
      summaries/<yymmddHHMMSS>.json      miadi.thread-summary/1
      notices/<yymmddHHMMSS>.json        miadi.completion-notice/1
    consent-asks/<id>.json               miadi.consent-ask/1
  inbox/                                 every call to her and every fact from the ledger, one file each (04 § 1.2, § 1.4)
  acts.jsonl                             miadi.delegated-act/1, one line per act, append only
```

- **Where her home is follows her identity** (Q3, `11` § 3). With an account of her own it is `/srv/miadi/agents/<her slug>/` on the factory host, the slug following her name (Q1). Added by a person, it is held under that person's account, and its place is settled with Q3. The tree is the same in both.
- `/srv/miadi` is archived daily and weekly by `scripts/ops/miadi-data-backup.sh`, so a home under it is kept with the chronicle's.
- No visitor of an episode reads her home. Her host's pages show each person what she keeps for them (`04` § 1.2 D).
- A summary can hold what was read in another person's session, so it stays in her home. An element of it leaves only under the crossing rule (`06` § 4), one at a time.
- **Working notes.** While a seat of hers works on an episode, her notes go to a scratch pad in that episode (Episode 257 `scratch-pad-design-261119.md`). Today an episode's `scratch/` is read by visitors (that design's D1 is open). So a pad holds only what its readers may read. Anything read under a consent rule stays in her home.

## 2. Records that are hers

### 2.1 Watch, `miadi.thread-watch/1`

One per thread she follows for one person.

```ts
type ThreadWatch = {
  schema: "miadi.thread-watch/1"
  id: string                             // "watch:<uuid>"
  revision: number                       // raised by one on every change
  for: PersonRef
  opened: { at: string; by: Actor; request_id: string }
  thread: ThreadRef                      // the thread followed, where its keeper keeps it
  joined: boolean                        // she joined a thread another keeps
  concern: string                        // copied from the thread at opening, for reading on a phone
  seat: { session: string; tmux?: string; handle?: string; mission?: string; team?: string; binding_source: string }
  source: { kind: "capture" | "witness"; record?: string }   // where summaries are read from (04 § 2.2)
  episode?: EpisodeRef
  consent: { level: "L1" | "L2" | "L3" | "L4"; rule: string; owner: PersonRef; concerned: PersonRef[]; state: "given" | "asked" | "withdrawn"; record?: string }
  relation?: string | "unrecorded"      // the wheel's record of her relation with the agent who works the thread (§ 4). A watch needs none
  on: FactName[]                         // default: assistant.stop, session.end, feedback.corrective
  quiet_after: string                    // default: 24 hours
  summary_depth: "glance" | "turns"      // default: glance
  subscriptions: SubscriptionRef[]
  summaries: string[]                    // ids, newest last
  notices: string[]
  commitments: {
    id: string
    text: string                         // what the agent said it would do, in its words
    source: string                       // session id and the prompt or reply where it was said, or a commit
    due?: string                         // only when the agent named a time
    state: CommitmentState
    evidence?: string                    // what shows it kept
    released_by?: Actor                  // the person served (adjust_watch release), or the agent in its own words, read from a summary
  }[]
  state: WatchState
  state_note?: string                    // her own word, kept as written
  last_read_at?: string
}
type WatchState = "asking" | "following" | "paused" | "held" | "ended"
type CommitmentState = "open" | "kept" | "released" | "not_kept"
```

| From | To | Moved by |
|---|---|---|
| (new) | `asking` | `follow_thread`, when the owner's consent at L1 is not recorded. Nothing is read |
| (new) | `following` | `follow_thread`, when it is |
| `asking` | `following` | the owner's consent record appears (`05` § 3) |
| `asking` | `ended` | the owner declines |
| `following` | `paused` | `adjust_watch` pause |
| `paused` | `following` | `adjust_watch` resume |
| `following`, `paused` | `held` | she finds the consent record withdrawn when she reads it again before a read or a crossing, or the session moves out of what its rule covers. Nothing is read from that moment |
| `held` | `following` | consent is recorded again |
| any but `ended` | `ended` | `adjust_watch` end, or the thread's keeper records it `resolved` or `superseded` |

`ended` never closes the session and never changes a thread another keeper keeps.

A commitment is `not_kept` only when its `due` passed with no evidence. A commitment with no `due` stays `open` until it is kept or released. She records it. She does not judge it.

### 2.2 The threads she keeps, `threads.yaml` in her person folder

A thread she opened (`follow_thread`, open) is kept here, in the shape of an episode's `threads.yaml` (`code`, `thread`, `wanted_result`, `current_reality`, `state`, `state_note`, `opened_at`, `opened_by`, `beats`), with `thread_type: seat` and `place_of_work` naming the agent's session. This follows miadisabelle/asterion#20: a `seat` thread is kept by a seat's own record, as Mino's `INDEX.md` rows are. Codes are `ST1`, `ST2`, … per person.

| State | Recorded when |
|---|---|
| `emerging` | opened, and the seat has not worked on it yet |
| `active` | the first fact or summary shows the seat working on it |
| `resolved` | the person served said the concern is met, or accepted the mission's result |
| `deferred`, `blocked`, `superseded` | on the person's word, or from a summary's `holds`, with her word in `state_note` |

### 2.3 Thread summary, `miadi.thread-summary/1`

Shape in `04-interface.spec.md` § 3. Written once, never edited. A later summary is a new file.

### 2.4 Completion notice, `miadi.completion-notice/1`

Shape in `04-interface.spec.md` § 4. Its `decision` part is updated from the connector's decision, never set by her.

### 2.5 Consent ask, `miadi.consent-ask/1`

```ts
type ConsentAsk = {
  schema: "miadi.consent-ask/1"
  id: string                             // "consent-ask:<uuid>"
  for: PersonRef                         // the person served
  concerned: PersonRef                   // the person whose agreement is asked
  element: { ref: string; kind: string; described: string }
  from_space: string
  to_space: string
  purpose: string
  channel: "mail" | "page" | "participant_consent"
  first_mail_word?: { by: PersonRef; at: string }   // the word of the person served before a first mail
  sent?: { at: string; message_id?: string; request?: string }
  reception?: string
  answer?: { at: string; words: string; verified_sender: boolean }   // the person's words, verbatim
  recorded?: string                      // the consent record's id, once its keeper wrote it (§ 3)
  state: "drafted" | "asked" | "answered" | "recorded" | "declined" | "withdrawn"
}
```

These states follow "the life of one ask" (staging `a-seat-writes-from-its-own-address-261121/concepts.md` C3). An answer from a sender the mail check does not authenticate stays `answered` with `verified_sender: false` and is offered, never recorded. `withdrawn` stops further crossings of that element from that moment. What was read before cannot be unread, and the record says who read it.

### 2.6 Act, `miadi.delegated-act/1`

One line of `acts.jsonl` for every operation she runs.

```ts
type DelegatedAct = {
  schema: "miadi.delegated-act/1"
  id: string                             // "act:<uuid>"
  at: string
  op: string                             // one of the thirteen operations
  request_id: string
  way_in: "conversation" | "mail" | "fact" | "web" | "agent"
  by_request_of: Actor                   // who called, from the credential the call presented (04 § 1.1)
  said_by?: string                       // who the caller said it was
  for: PersonRef
  answers_for_her: PersonRef | "unrecorded"   // who answers for what she does, read from the wheel's record of her origin (§ 4)
  relation: string | "unrecorded"        // for an act done with another agent: the wheel's record of their relation (§ 4)
  delegation: { kind: "asked_now" | "standing" | "earned"; rule: string }
  touched: string[]                      // addresses of every record read or written
  receipts?: string[]                    // what shows the act did what it says: a commit on origin, a check's result, a door's answer
  originated?: Originated[]              // what she originated in this act (04 § 1.3)
  not_done?: NotDone[]                   // what she did not do, and why
  result: "done" | "accepted" | "refused" | "held"
  held?: { what: string; why: string; ask?: string }[]
  her_session?: string                   // the session of hers that acted
}
```

- `asked_now`: the caller asked for this act in this call. `standing`: a standing word of the person covers it, and `rule` cites its entry (§ 2.7). `earned`: a kind of act the person let her decide alone after enough rulings (`06` § 5), cited in `rule`.
- The ledger is append only. A correction is a new act that names the act it corrects.
- **The name and the lineage.** `by_request_of` is the identity the call's credential names, and `said_by` keeps the caller's own word beside it. A call Iggy makes under Guillaume's sign-in reads `by_request_of` Guillaume, `said_by: "Iggy"`. Neither replaces the other. The eleven screenwalk registrations of 2026-11-23 and 2026-11-24 that stand under Guillaume's name alone are the case this wording exists for (`01` R8). When her act goes through a door that keeps only one of the two, her ledger keeps both and the door's record still shows one. That is a change for that door, named in `STATUS.md`, not something her ledger mends.
- **Read from the wheel, never filled by her.** `answers_for_her` and `relation` point at the wheel's records. Both read `unrecorded` until the wheel can hold them (`11` § 4). She writes neither from her own knowledge.
- `receipts`, `originated` and `not_done` are candidates from one companion session (`12` § 2, § 3).

### 2.7 A person's standing words, `standing.yaml` in her person folder

A standing word is something the person asked her to do every time: a working practice, a form for her reports, a thing never to do. On 2026-11-24 such a word was in a companion seat's memory and still "had to be asked again" (`12` § 5, X5). So for her it is a record, read with `list_watch` on every resumption.

```ts
type StandingWord = {
  id: string                             // "SW1", "SW2", … per person
  words: string                          // the person's own words, verbatim
  said: { at: string; where: string }    // the take, turn, mail or session where they were said
  covers: string                         // what kind of act it governs, in her words
  state: "in_force" | "withdrawn"
  withdrawn?: { at: string; where: string }
}
```

- She adds an entry only from the person's own words, with where they were said. She never writes one from what she infers the person prefers.
- An act done under one cites it: `delegation: { kind: "standing", rule: "SW3" }`.
- A standing word never covers any of the acts that always return to a person (`06` § 3).
- This record is this rewrite's own (`STATUS.md`, I7). Where a person's standing words live across all their agents is not settled anywhere: the connector's answers already speak of a person's "standing preferences".

## 3. Records she writes or reads through another keeper's door

| Record | Keeper and door | What she writes | What she never writes |
|---|---|---|---|
| A thread another keeps | its keeper: Mino's `INDEX.md`, a chart family, an episode's plot threads | nothing. She joins it with a watch | any field |
| A screenwalk registration | the screenwalk registry, `captures/screenwalk-<id>/registration.json` | when she carries the flow (Q9), a whole registration at landing through the entry door, with its starter prompts (`knowledge.prompts`). For a registration that exists: a proposal round, purpose lists and segments, routes (the actions `propose`, `revise`, `purpose`, `purpose_segment`, `route`), and amended parts (the entry door's amend, which since jgwill/Miadi#1084 also replaces `stages` and `editing`) | a decision, a testimony, a verification by a person, a settled name |
| A record in the connector's ledger: an observation, an inquiry, a candidate beat, an evaluation | the connector, `ledger.jsonl`, through `append_observation`, `open_inquiry`, `propose_narrative_beat`, `record_evaluation` | the text, its claim category, and the episode's address among its references, after the crossing check | a record in a person's name. A record whose text a person has not allowed every reader with the read tier to see |
| A message to an agent | the door that carried it: the steering door, a circle, an episode's comments, and the door for agents once it exists | the message, under her own credential | a message in a person's voice. The person's ruling on a held message |
| A route | the routed item's record (a segment's `routes`) | `kind`, `ref`, `by`, `at`, `note` | the receiver's own record |
| An ask | where its subject lives (`rispecs/attention-and-rulings/` § 1), or the door that owns the decision | the question, options, evidence, `for` profile, `by_when` | its answer |
| A subscription | a factory subscription line (`lib/factory-events.ts`) | her own | a person's subscription |
| A reception | `packages/receptions` | the reception that waits for a reply to her mail | |
| A chart and its beats | the chronicle wheel | beats on a chart a person asked her to keep | beats in a person's or another agent's voice |
| A relation | the chronicle's relation doors | relations between addressed artefacts | |
| A consent record | its keeper (below) | nothing | the record |
| A report | the channel: mail, beat, comment, circle | the report, under her signature | a report signed as the person |

**The consent record she reads.** She never writes it. She reads it before any crossing, in this shape:

```ts
type ConsentRecord = {
  schema: "miadi.consent-record/1"
  id: string
  element: { ref: string; kind: string }   // or the session itself, for a reading or steering level
  concerned: PersonRef                     // who gave it
  purpose: string
  to_space: string
  given: { at: string; words: string }     // the address of the concerned person's own words: a mail uid, a circle turn, a participant-consent answer
  recorded: { by: PersonRef; at: string }  // the keeper who wrote it
  state: "given" | "withdrawn"
  withdrawn_at?: string
}
```

- The concerned person gives consent. The keeper of consent for that space records it. For the work with Jerry in Episode 257 the keeper is Guillaume, as the book's rule says consent is "recorded only by Guillaume" (concepts C6).
- For a person on the record in a video, the connector's participant consent is the record today.
- Elsewhere this record has no home yet. Where consent records live is Q11.

## 4. Records of the Medicine Wheel that say who she is and whom she is in relation with

They are drawn in Episode 580 (miadi-chronicle://580) as a desired future, in draft zero. None exists on the wheel on 2026-11-24 (`11` § 4). She reads them. She never writes them, never copies them into her home, and never fills in their absence from what she knows.

| Record, as the drawing names it | Says | She reads it to | Written by |
|---|---|---|---|
| `Making` | who made her, since when, in that person's own words, and who answers for what she does | carry the lineage of each act (§ 2.6), and know whom a held act returns to | the person, when they register or add her |
| `Agent.registered_as` | which of the two ways she is registered | nothing in her operations changes with it. It decides her home, her address and her kind (`11` § 3) | the factory, at registration |
| `Credential` | the token she signs with, who issued it, whether it is active | sign every write as herself | the factory. Its reach and expiry are open (Episode 580's Q8) |
| `AgentRelation` | her relation with one agent: its purpose, its state, the consent of the person who answers | know whether she may write to that agent (`04` § 2.3) | the two agents propose and agree. The person consents |
| `Contract` | which kinds of message may pass, and what goes to the person first | choose a message's kind, and hold what must go to the person | both agents, together. Each version replaces the last |
| `Message` | one message, its kind, its signature, where it stands in its passage, the person's ruling when it was held | report a message's passage and carry a ruling in her answer | the door that carries it. The ruling, by the person, in their own words |

## 5. Her state changes, as transitions

Guillaume asked that the relation "live inside state machine transitions — detecting events, helping transitions happen", "while keeping the human near the loop" (`11` § 4). Every state of a record of hers changes by a transition that names the event detected, who helps it happen, and where the person stands. The watch's rows are drawn in `watch_lifecycle.smdf.json` (2026-11-28, RISE 2.3.0). The other rows wait for the joint walk-through of Episode 580's system, because several of them move Episode 580's own records.

| Record | Transition | The event detected | Who helps it happen | Where the person stands |
|---|---|---|---|---|
| Watch | new → `asking` | `follow_thread` on a session whose owner has not consented | she asks (`ask_consent`) | the owner's consent is what moves it on |
| Watch | `asking` → `following` | a consent record appears | the keeper of consent records it | the owner gave it. The keeper wrote it |
| Watch | `following` → `held` | she reads the consent record again and finds it withdrawn | she stops reading | the owner withdrew |
| Watch | any → `ended` | `adjust_watch` end, or the thread's keeper records it resolved | she ends her following, never the session | the person served asks, or the keeper decides |
| Thread she keeps | `emerging` → `active` | the first fact or summary shows the seat at work | she records it | not asked |
| Thread she keeps | `active` → `resolved` | the person says the concern is met, or accepts the mission's result | she records their word | the person decides |
| Commitment | `open` → `kept` | evidence in a later summary: a commit on origin, a sent report | the interpreter's reading, checked on origin | not asked |
| Commitment | `open` → `released` | `adjust_watch` release, or the agent's own words in a summary | she records who released it | the person served, or the agent for its own promise |
| Consent ask | `asked` → `answered` | a reply on the thread (`mail.received`), a participant-consent answer | a reception matches it to the ask | the person concerned answered |
| Consent ask | `answered` → `recorded` | the keeper writes the consent record | she offers the answer to the keeper | the keeper records. She never does |
| Completion notice | decision `awaiting` → decided | the connector's decision on the completion request | she reads it into the notice | the person decides on the approval page |
| Originated item | `offered` → `kept`, `changed` or `set_aside` | the person's ruling, in their words | she records the words | the person rules |
| Her relation with an agent (the wheel's) | `proposed` → `active` | the contract agreed by both, and the consent of the person who answers | the two agents, then the person | the person consents. Nothing passes before |
| A message of hers (the door's) | `heard` → `held_for_person` → `ruled` | the contract sends its kind to the person first | the receiving agent puts it to the person with its position | the person rules, in their own words |

Every row that waits for a person is a return point. Between them she does not ask for a decision.
