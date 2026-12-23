# 10 — The FollowUp lifecycle of a walk (Iggy's Portal)

Builds jgwill/Miadi#1241, and Guillaume's two decisions of 2026-12-21 (jgwill/Miadi#1323): follow-ups are born with the registration as candidates, and an open one nobody claims goes stale after 14 days. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-portal.ts`. Doors: `app/api/screenwalks/registrations/[id]/followups/`. The Discovery log it links to is `09-portal-discovery-log.spec.md`.

## What exists

A FollowUp is a related entity of a registration. The registration's segment (`fu-n`, `un-n`, its timeframe, the owner as named in the walk) stays the source citation. The FollowUp carries the lifecycle in an append-only event log beside the registration, `captures/screenwalk-<id>/followups.jsonl`. The registration is not changed. Each write is landed in the chronicle by path.

Identity follows the Cosmo report template's model (`screenwalk-report-template-261126`: Walk produces FollowUp; `text`, `kind`, `routed_to`, `owner`). The template's `owner` is `named_in_walk` here. `action` is added to its kinds for work a walk names. A FollowUp born from a segment keeps the segment's id (`fu-1`). Any other is `f-<n>`, and so is one whose segment's id was taken first by another list's segment.

## Birth

A walk's follow-ups are born with its registration, in the same commit. Every segment of its `follow-up` and `unfinished` lists becomes a FollowUp, and all of them are candidates. Nothing waits for a manual birth to exist. Nothing is open until it is promoted: by a person, or by an agent where the take-up model says an agent can take it (below).

- **Who and why.** The birth is recorded under the registering actor, in the capacity "The registry's rule: follow-ups are born as candidates at registration", and its event carries `brought_by: "registration"`.
- **An amendment** that adds segments bears them the same way, with `brought_by: "amendment"`. So do the acts `purpose` and `purpose_segment`. An amendment that gives an id already born to other words bears nothing again: the FollowUp keeps the words cited at its birth.
- **A list that repeats another whole** (`duplicate_of`, `identical`) bears nothing, since its purpose was not answered.
- **A birth that fails** never undoes a registration. The door's answer says it is owed, and the record page offers it. The door's check (`dry_run`) names what would be born.
- **From when.** The rule governs the walks registered from the decision on, 2026-12-21 23:50 UTC (`FOLLOWUPS_BORN_AT_REGISTRATION`). A walk registered before stays as it is, amended or not: its page offers the birth as an act, a stated follow-up is born open there, and an unfinished item a candidate.

**Promotion.** One press on the candidate's row promotes it. It is the lifecycle's `confirm` act and its `confirmed` event, unchanged: candidate → open, a named confirmation. The two mean the same, so no event was added. The id does not change with the state: `u-1` promoted is `u-1`, open, because the id is the citation's.

## Lifecycle

candidate → open → claimed → in_progress → blocked → contributed → verified → done, plus declined, superseded, reopened.

| act | from | requires |
|---|---|---|
| born | | a cited source: `segment` (purpose, segment), `question` (its position), `validation` (ref), `discovery` (d-n), `addition` (said_by, where). A person's named addition is born open. Every segment and every other source is born a candidate. Birth says what holds for a walk registered before the decision. |
| confirm | candidate | the actor is the named confirmer. The record page's Promote is this act. |
| claim, release, start | open or reopened; claimed or in_progress; claimed | release and start are the claimant's, or a steward's |
| block, unblock | open, claimed, in_progress, reopened; blocked | block names one or more open discoveries, and each gets a `linked` event. Resolving a discovery unblocks its follow-ups by itself, with an `unblocked` event on both logs. A manual unblock needs a reason. |
| evidence | any worked state | `{ kind, ref }`, kind one of registry-revision, media, youtube (with `read_back`), goal, issue, pr, ceremony-turn, file, commit |
| contribute | claimed, in_progress | evidence, given now or before. This is not completion. |
| verify | contributed | `method`: registry-read-back, watch-page, listening, file-check. The verifier is the actor. A verifier who contributed it says so with `same_as_contributor: true`, or is refused. |
| done | verified | evidence. `done_by` and `done_at` are the act's actor and time. |
| decline | any open state | reason. The decider is the actor. |
| supersede | any not closed | link |
| reopen | contributed, verified, done, declined, superseded | reason. History is kept and the claim is cleared. |
| rule | any the take-up model has read | a person, `outcome` (one of the model's five) and `words`. The state does not move. |
| note, route | any; any not closed | text; `{ kind, ref }`. Routing does not move the FollowUp. |

Every act carries the token's actor and the caller's capacity label (`unstated` when none was given). Roles stay apart: `named_in_walk`, `claimed_by`, the verifier, and the decider of a decline.

## Doors

- `GET /api/screenwalks/registrations/<id>/followups` returns the follow-ups grouped as Needs attention (candidate, open, reopened), In hand (claimed, in_progress, contributed, verified), Blocked, Done (with evidence), Declined or superseded, plus counts by state. `?format=events&since=<seq>` returns the log. For a walk the take-up model reads, `take_up` gives how many of each answer, the ids not read, the words of each answer, and how an agent uses them.
- `POST …/followups` bears one, or with `{ seed: { purpose: "follow-ups" } }` every segment of a list not yet born. With `{ take_up: "unread" }`, or a list of ids, it asks the take-up model about them, waits, and answers what was read and what was not, with why.
- `GET` and `POST …/followups/<id>` read one, or act: `{ act, … }`.

Rights are the Discovery log's (09).

## Stale

A follow-up open or reopened, unclaimed, with no event for more than N days, is flagged stale. N is `MIADI_FOLLOWUP_STALE_DAYS`, set to 14 on the :3335 service: Guillaume confirmed 14 days on 2026-12-21 (jgwill/Miadi#1323). The door answers `stale: { state: "in-effect", days: 14 }` and each item carries `stale`. The record page marks the row. A server without the setting flags nothing and answers `state: "unset"`.

A candidate is never flagged. Nobody has taken it as work yet, and it stays under Needs attention until a person promotes or declines it.

## The take-up answer

On 2026-12-22 at 22:57 Guillaume added to the decision (take 261222225745 of Episode 587, miadi-chronicle://587): some follow-ups are "obvious steps that don't need a human to actually say yes", and he asked for "a way to classify and decide to do them". A decision model answers it, `follow-up-take-up.dmdf.json` in this folder (`FollowUpTakeUp` 0.1.0), made and measured in Episode 587 on December's walks. Its test pins the document's sha256.

- **When.** Once a registration, an amendment or a birth by an act is written and answered, the model reads each FollowUp born, four at a time. The registration never waits for it and never fails because of it. Its answer says whether the model was asked, in `notes` and in `followups.take_up`. Only the walks whose follow-ups are born at registration are read. No timer asks for anything.
- **What it is given.** The item and who the walk names for it, the walk's title and 900 characters of its description, the eight issues of jgwill/Miadi, jgwill/miadi-orchestration-kit, jgwill/medicine-wheel and jgwill/smcraft nearest in words with the three nearest follow-ups of later walks, and what an agent may do alone. `lib/follow-up-take-up-values.ts` builds them as December's run did.
- **What is kept.** One `take-up-read` event per answer in the FollowUp's log: outcome, rule, decision id, the model's name, version and sha256, the time, and the records it was given, with their titles. The page shows the four nearest where the answer rests on a record. A second run adds an event and hides none. For a real walk the run's whole line also goes to the model's ledger on the host, `~/.miadi/decisions/follow-up-take-up.jsonl` (`FOLLOW_UP_TAKE_UP_LEDGER`), from which `smcx decide` replays it. A test record writes no line there.
- **No answer.** When the key, the engine or the issues cannot be reached, or a question came back unanswered, nothing is kept. The model's own fallback is not shown as an answer. The row says that it was not read yet, the section says why, and one button asks again.

| outcome | on the page |
|---|---|
| `agent_now` | An agent can take this |
| `person_first` | A person comes first |
| `done_already` | May be finished: its proof is looked for first |
| `carried_elsewhere` | Another record may carry this |
| `not_a_task` | Not a task |

- **It changes no state.** A candidate stays a candidate until it is promoted. A person promotes any. An agent promotes only one whose standing answer is `agent_now`, under its own name, and any other `confirm` of an agent is refused (409). A walk the model does not read keeps the rule it had.
- **A person corrects it** in one act on the row, `rule`, with the answer it should have given and their words. The list leaves out the answer that stands. The ruling is kept as a `take-up-ruled` event and as a `ruling` line beside the run in the ledger, where the model is corrected from. The ruling stands over the answer and over any later run. An agent that reads it otherwise writes a note.
- **An answer is a lead.** The model reads titles, not finished work: several of December's `agent_now` were already done. The page, the JSON door and this specification say the same thing to whoever takes one up: look first for the proof that the work is finished, and do the work if it is not.
- **Stale.** The model's answer is not an event of the work, so it does not clear a stale flag. A person's ruling does.
- **Near the bar.** The bars are at 0.7 and 0.3, not yet calibrated. An item whose `clear_result` sits on the bar can be answered `agent_now` in one run and `person_first` in the next: seen on 2026-12-23, seven runs of the same words between 0.65 and 0.72.

## The phase after this one

Guillaume named it with the decision, and it is not built here: how a follow-up comes back to a steward (Iggy, Sugi, or anyone else in the factory community who can be responsible for the action), and how an action is triggered once follow-ups are standing somewhere. His aim is to be able to tell Jerry and Sugi: "there are actions you can pick up", take the intention and do something about it. No agent picks up follow-ups on a timer.
