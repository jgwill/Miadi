# 05 — Her records

> What she inscribes, where it lives, and its states. Two groups: the records that are hers, and the records she writes or reads through another keeper's door. She never keeps a copy of a record another keeper holds.

## 1. Where her own records live

Outside every episode room, in her home on the factory host:

```
/srv/miadi/agents/<her slug>/            the slug follows her name (Q1)
  persons/<person node>/                 one folder per person served (Q2)
    threads.yaml                         the threads she keeps, one entry per thread (§ 2.2)
    watches/<watch id>/
      watch.json                         miadi.thread-watch/1
      summaries/<yymmddHHMMSS>.json      miadi.thread-summary/1
      notices/<yymmddHHMMSS>.json        miadi.completion-notice/1
    consent-asks/<id>.json               miadi.consent-ask/1
  inbox/                                 calls from her door and facts from the ledger, one file each (04 § 1.4)
  acts.jsonl                             miadi.delegated-act/1, one line per act, append only
```

- `/srv/miadi` is archived daily and weekly by `scripts/ops/miadi-data-backup.sh`, so her records are kept with the chronicle's.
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
  by_request_of: Actor                   // who called, from the call's sign-in
  said_by?: string                       // who the caller said it was
  for: PersonRef
  relationship: string | "unrecorded"    // the wheel's record of the relationship the act was done in (11 § 3)
  delegation: { kind: "asked_now" | "standing" | "earned"; rule: string }
  touched: string[]                      // addresses of every record read or written
  result: "done" | "accepted" | "refused" | "held"
  held?: { what: string; why: string; ask?: string }[]
  her_session?: string                   // the session of hers that acted
}
```

- `asked_now`: the caller asked for this act in this call. `standing`: a standing word of the person covers it, cited in `rule`. `earned`: a kind of act the person let her decide alone after enough rulings (`06` § 5), cited in `rule`.
- The ledger is append only. A correction is a new act that names the act it corrects.
- `by_request_of` is the identity the call's credential names. `said_by` keeps the caller's own word beside it, so a call Iggy makes under Guillaume's sign-in reads `by_request_of` Guillaume, `said_by: "Iggy"`. Neither replaces the other. The six screenwalk registrations of 2026-11-23, made through the entry door under Guillaume's sign-in and standing under his name alone, are the case this wording exists for (`11` § 4).
- `relationship` is `unrecorded` until the wheel can describe the relationship (`11` § 3). She never fills it from her own records.

## 3. Records she writes or reads through another keeper's door

| Record | Keeper and door | What she writes | What she never writes |
|---|---|---|---|
| A thread another keeps | its keeper: Mino's `INDEX.md`, a chart family, an episode's plot threads | nothing. She joins it with a watch | any field |
| A screenwalk registration | the screenwalk registry, `captures/screenwalk-<id>/registration.json` | a whole registration at landing through the entry door, with its starter prompts (`knowledge.prompts`), and after it a proposal round, purpose lists and segments, routes (the actions `propose`, `revise`, `purpose`, `purpose_segment`, `route`), and amended parts (the entry door's amend, which since jgwill/Miadi#1084 also replaces `stages` and `editing`) | a decision, a testimony, a verification by a person, a settled name |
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
