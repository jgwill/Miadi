# 09 — The Discovery log of a walk (Iggy's Portal)

Builds jgwill/Miadi#1242. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-portal.ts`. Doors: `app/api/screenwalks/registrations/[id]/discoveries/` and `app/api/screenwalks/discoveries/`.

## What exists

A Discovery is what the registering agent wanted to do mid-registration and could not. It is kept beside the registration as an append-only event log, `captures/screenwalk-<id>/discoveries.jsonl`, one line per act. The registration is not changed and its revision does not move. Each write is landed in the chronicle by path, as the registry lands its own.

| field | from |
|---|---|
| `id` | `d-<n>` in the walk, in capture order |
| `screenwalk`, `revision` | the walk and the registration revision the discovery was made on |
| `discovered_by` | who discovered it, when the recorder relays another agent's discovery |
| `recorded_by`, `capacity` | the token's actor, and the capacity label the caller gave (`unstated` when none) |
| `kind` | cannot-do, missing-permission, missing-data, schema-gap, name-unsettled, transcription-absent, other |
| `description`, `wanted_action`, `tried`, `answered`, `blocked_by` | the agent's words |
| `state` | new → triaged → resolved or wont-fix |
| `triage` | outcome (routed, accepted-limitation, needs-decision), severity, suggested route, and for needs-decision the question and the six-trigger gate's trigger |
| `routed_to`, `notes`, `resolution`, `wont_fix`, `history` | from the events |

## Doors

- `POST /api/screenwalks/registrations/<id>/discoveries` captures one in one call. Required: `wanted_action`, `tried`, `answered`. Optional: `kind` (default `other`), `description`, `blocked_by`, `discovered_by`, `capacity`, `agent`, `expected_seq`.
- `GET /api/screenwalks/registrations/<id>/discoveries` lists the walk's discoveries with counts by state. `?format=events&since=<seq>` returns the log from an event on.
- `GET` and `POST /api/screenwalks/registrations/<id>/discoveries/<d-n>` read one, or act on it: `triage` (outcome, severity and suggested_route required), `route`, `note`, `resolve` (link required), `wont-fix` (reason required). A resolved or won't-fix discovery takes notes only.
- `GET /api/screenwalks/discoveries?state=open&kind=<kind>` counts what agents are hitting across the walks the caller may read, by kind. Open means new or triaged.

## Rights

Whoever may read the registration reads and acts here: a steward (`screenwalk_steward`, the writer token), a reviewer (`screenwalk_review`, a facilitator of a circle of the walk's episode) and the person who registered it. No permission was added. A write takes a token in a header, or the sign-in cookie from the page only.

## Recorded, not ruled

- A needs-decision triage names the trigger it meets (deletion, credential, name, money, someone-elses-repository, outside-audience) or `none`. `reaches_person` is true for a trigger. Nothing here decides the item.
- The permission questions of jgwill/Miadi#1242 (screenwalk_steward and screenwalk_review as the portal's rights) stay open there.
