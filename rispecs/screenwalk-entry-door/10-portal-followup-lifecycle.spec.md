# 10 — The FollowUp lifecycle of a walk (Iggy's Portal)

Builds jgwill/Miadi#1241. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-portal.ts`. Doors: `app/api/screenwalks/registrations/[id]/followups/`. The Discovery log it links to is `09-portal-discovery-log.spec.md`.

## What exists

A FollowUp is a related entity of a registration. The registration's segment (`fu-n`, `un-n`, its timeframe, the owner as named in the walk) stays the source citation. The FollowUp carries the lifecycle in an append-only event log beside the registration, `captures/screenwalk-<id>/followups.jsonl`. The registration is not changed. Each write is landed in the chronicle by path.

Identity follows the Cosmo report template's model (`screenwalk-report-template-261126`: Walk produces FollowUp; `text`, `kind`, `routed_to`, `owner`). The template's `owner` is `named_in_walk` here. `action` is added to its kinds for work a walk names. A FollowUp born from a segment keeps the segment's id (`fu-1`). Any other is `f-<n>`.

## Lifecycle

candidate → open → claimed → in_progress → blocked → contributed → verified → done, plus declined, superseded, reopened.

| act | from | requires |
|---|---|---|
| born | | a cited source: `segment` (purpose, segment), `question` (its position), `validation` (ref), `discovery` (d-n), `addition` (said_by, where). A segment of a `follow-up` list and a person's named addition are born open. Every other source is born a candidate. |
| confirm | candidate | the actor is the named confirmer |
| claim, release, start | open or reopened; claimed or in_progress; claimed | release and start are the claimant's, or a steward's |
| block, unblock | open, claimed, in_progress, reopened; blocked | block names one or more open discoveries, and each gets a `linked` event. Resolving a discovery unblocks its follow-ups by itself, with an `unblocked` event on both logs. A manual unblock needs a reason. |
| evidence | any worked state | `{ kind, ref }`, kind one of registry-revision, media, youtube (with `read_back`), goal, issue, pr, ceremony-turn, file, commit |
| contribute | claimed, in_progress | evidence, given now or before. This is not completion. |
| verify | contributed | `method`: registry-read-back, watch-page, listening, file-check. The verifier is the actor. A verifier who contributed it says so with `same_as_contributor: true`, or is refused. |
| done | verified | evidence. `done_by` and `done_at` are the act's actor and time. |
| decline | any open state | reason. The decider is the actor. |
| supersede | any not closed | link |
| reopen | contributed, verified, done, declined, superseded | reason. History is kept and the claim is cleared. |
| note, route | any; any not closed | text; `{ kind, ref }`. Routing does not move the FollowUp. |

Every act carries the token's actor and the caller's capacity label (`unstated` when none was given). Roles stay apart: `named_in_walk`, `claimed_by`, the verifier, and the decider of a decline.

## Doors

- `GET /api/screenwalks/registrations/<id>/followups` returns the follow-ups grouped as Needs attention (candidate, open, reopened), In hand (claimed, in_progress, contributed, verified), Blocked, Done (with evidence), Declined or superseded, plus counts by state. `?format=events&since=<seq>` returns the log.
- `POST …/followups` bears one, or with `{ seed: { purpose: "follow-ups" } }` every segment of a list not yet born.
- `GET` and `POST …/followups/<id>` read one, or act: `{ act, … }`.

Rights are the Discovery log's (09).

## Held

The stale flag (open, unclaimed, no event for N days) reads N from `MIADI_FOLLOWUP_STALE_DAYS`. While that setting is unset, no follow-up carries the flag and the answer says `stale: { state: "held", proposed_days: 14, lifted_by: "Guillaume", recorded_in: "Episode 592's circle" }`. 14 days is proposed in jgwill/Miadi#1241 and is Guillaume's to confirm.
