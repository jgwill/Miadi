# 13 — Audience projections of a walk (Iggy's Portal)

Builds jgwill/Miadi#1243 on the read side. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-audience.ts`. Door: `app/api/screenwalks/registrations/[id]/audience/`. Reads the registration, the FollowUp log of `10-portal-followup-lifecycle.spec.md` and the asset manifest of `12-portal-asset-manifest.spec.md`.

## What exists

Three read projections over one registration record and its follow-up log. A projection is a new object built by allow-list from the parts its type may see. It is never the record, the event log or the agent feed. A field the record gains later appears in no projection until this module names it. Makers are not an audience (Cosmo C4): they appear in provenance by name and kind, never with a wheel id, a session or a seat.

The keys A, B and C are stable. Their labels are configurable (`MIADI_PORTAL_AUDIENCE_LABELS`, JSON with keys A, B, C), because B's rename is proposed to the circle and not decided. Unset, the labels are the issue's words: "Indigenous communities and film circles", "Learners and witnesses", "Contributing audience".

## Type B, learners and witnesses (`witnessView`)

| part | what it holds |
|---|---|
| walk | id, reference, revision, status, registered (at, by name), the video as uploaded |
| naming | rounds and their proposals, decisions with their notes, testimonies (id, round, kind, length, by name), names with their state (an unsettled name reads `unconfirmed`) |
| blue | stages, coverage, the questioning (each prompt's type, address, what it asks, its state and reach) |
| knowledge | transcript parts, segments, aspects, sources, questions, observations, segmentations, each with `verification` and who verified it against what |
| purposes | each list and its segments with their verification and a routing state (routed, held, awaiting) |
| topics, notices, relations, resupply, editing, amendments | as recorded |
| followups | each follow-up's outcome: `waiting` (open, claimed, in_progress, blocked, reopened), `unverified` (contributed), `verified`, `done`, `declined`, `superseded`, with its evidence, verifier and method. Counts per outcome. |
| manifest | `witnessManifest` over the manifest door's reading (jgwill/Miadi#1240): each asset's identity, kind, source, version, contributors and whether their agreement is recorded, the audiences it is cleared for (`cleared_for.B`, `cleared_for.C`: every contributor's recorded agreement includes the type, nobody withdrew, no takedown was honoured), its takedown or re-cut requests (kind, state, when), the verification of the words it carries, its custody state and why, and whether reuse is offered. Never a maker's seat, a custody holder's path, the retrieval door, a request's reason or the asset's working notes. |
| excluded | the list below, by name |

Type B never shows: discoveries; a follow-up's claims, routes, notes, blocks or history; a candidate follow-up (an inference waiting for a named confirmation); where a purpose segment was routed; file paths and digests; makers' wheel ids, sessions and seats; `extensions` and `schema_history`. A follow-up born from a discovery shows neither the discovery's id nor its words.

## Type C, contributing audience (`contributorView`)

Everything Type B sees. For a walk the contributor is confirmed for, walk by walk: `working`, the follow-ups in working form (state as it is, who claimed it, where it was routed, which discoveries block it by id, evidence) and where each purpose segment was routed. Unconfirmed, `working` is null and the view equals Type B. `own` lists the follow-ups the contributor claimed, contributed or verified, matched by wheel id before name. The contribution door (testimony, media, correction, takedown or re-cut request) is not built: `own.contributions` reads held. `capacity.token` reads `not asserted` while Gerico's C1 question is with Cosmo.

Type C never shows discoveries' words or the event log itself.

## Type A, public (`publicView`): a function and its tests, no route

Three gates, all must open, else `published: false` with the reason:

1. A-HOLD (Innu-language holders) is lifted by a record. It stands unless lifted, and `in_effect` wins over a lift.
2. The walk's audience includes A. Unassigned means do not publish (readiness indicator 7).
3. Guillaume decided a public Portal rendering for this walk.

Then it shows: the decided names (an approved round) that present no unsettled name, the video, the stated purposes a person verified, and Shorts that are public, online or registered, and cleared for A. A text that presents an unsettled name in any written form (heard or likely, with or without its article) is withheld and the reason is given. Public testimony waits for testimony that carries its consent and Type A clearance (jgwill/Miadi#1240).

Type A never shows: the questioning, discoveries, follow-ups, unsettled names, SharedSpark hunting notes, relations, makers' names, or any wheel id.

## The door

`GET /api/screenwalks/registrations/<id>/audience?type=B|C[&contributor=<name>&contributor_id=<wheel id>&confirmed=preview]`

No record names a Type B reader or confirms a Type C contributor yet. The walk's makers (a steward, a reviewer, the registrant) read the projections as a preview: the answer carries `preview: true`, the reader's right, and `held`. Anyone else signed in gets 404, as the registry answers. No token gets 401. `type=A` answers 404 `no_public_route`.

## Held

| what | recorded in | lifted by |
|---|---|---|
| Audience questions Q1 to Q6 | goal goal_3d6fea136d8b | Guillaume |
| Who is a Type B reader, who confirms a Type C contributor | jgwill/Miadi#1243 | Guillaume |
| L1/L2 learners and human screenwalk reviewers as Type B members | audience Q5 | Guillaume |
| A public Portal rendering, per walk | jgwill/Miadi#1243 | Guillaume |
| A-HOLD | jgwill/Miadi#1243 | the Innu-language holders, never the factory |
| Automatic publishing for the Portal page and feed | jgwill/Miadi#1239 | Guillaume |
| Gerico's C1 token question | relayed to Cosmo 2026-12-06 | Cosmo |

## Tests

`packages/episodic-memory-schema/test/screenwalk-portal-audience.test.mjs`. The walk tests read walk 2612040600 « Naming the Interlocutrice » from the chronicle on the host (`MIADI_CHRONICLE_ROOT`), a walk with a discovery, three unsettled names and SharedSpark hunting notes. The walk is not copied into this public repository: a host without it skips those tests. Shape tests run everywhere.
