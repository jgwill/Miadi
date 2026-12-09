# 11 — The event feed of a walk (Iggy's Portal)

Builds jgwill/Miadi#1244. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-feed.ts`. Server side: `lib/screenwalk-feed.ts`. It reads the registration record and the two logs of `09-portal-discovery-log.spec.md` and `10-portal-followup-lifecycle.spec.md`.

## What exists

One stream of what happens to a screenwalk registration and its portal records, rendered two ways from the same events: a cursor-based JSON stream for agents, and Atom for syndication. The feed authors nothing. Each event is read from `registration.json` or from `followups.jsonl` and `discoveries.jsonl` beside it. Its `data` is the record's part or the log line's data as written, and its `summary` is composed from that data only.

## Ids

The same in both renderings, IRIs under the walk's reference:

| id | event |
|---|---|
| `miadi-screenwalk:<stamp>@r<revision>` | the registration created (`@r1`), or amended through the entry door |
| `miadi-screenwalk:<stamp>/round/<n>` | a later round of names proposed |
| `miadi-screenwalk:<stamp>/decision/<uuid>` | a person's decision on a round |
| `miadi-screenwalk:<stamp>/testimony/<uuid>` | a person's recording kept with the registration |
| `miadi-screenwalk:<stamp>/followup/<id>@<seq>` | one event of the follow-up log |
| `miadi-screenwalk:<stamp>/discovery/<id>@<seq>` | one event of the discovery log |

The log name sits in the id because a follow-up born from a segment keeps the segment's id, which nothing stops from reading like a discovery's.

## Event types

`registration.created`, `registration.amended`, `registration.proposed`, `registration.decided`, `testimony.added`; `followup.<event>` for every event of the follow-up log (born, confirmed, claimed, released, started, noted, routed, blocked, unblocked, evidence-added, contributed, verified, done, declined, superseded, reopened); `discovery.filed` for a capture, and `discovery.<event>` for every other event of the discovery log (triaged, routed, noted, resolved, wont-fix, linked, unblocked). A log event of a kind added later is carried the same way: the feed hides nothing a log holds.

Every event carries `by` (the actor as the source wrote it) and `capacity` (the label the act carried, jgwill/Miadi#1233). `capacity` is `null` for the registry's own acts, which record none. `unstated` stays `unstated`. `source` names the file and the line's `seq`, or the record's part and index.

Two types the issue names have no source on main. Every answer lists them under `waiting`: `spoken-report.added` (jgwill/Miadi#1240, the report stored through the agent upload door of jgwill/Miadi#1220) and `short.registered` (jgwill/Miadi#1222, the Shorts registry in draft PR jgwill/Miadi#1245).

## The cursor

`cursor` is opaque to a reader: give it back as `since`. It holds, per walk, how far each source was delivered (rounds, amendments, decisions and testimonies by count, the two logs by last `seq`). Each source is read in its own order and the sources are merged by time, so a page ends on a prefix of every source. An event written late with an earlier time is still delivered, and no event is delivered twice. `limit` (1 to 1000, default 200) stops a page and `more` says so. `type` (a comma list of types, or families as `followup.*`) filters, and the events passed over count as read. A cursor the feed did not give is refused (400).

## Doors

- `GET /api/screenwalks/events?since=&limit=&type=` gives the events of every walk the caller may read, oldest first, with `walks` (each walk as it stands, its id `<stamp>@r<revision>`), `links.next`, `waiting` and `access`.
- `GET /api/screenwalks/registrations/<id>/events?since=&limit=&type=` gives the same for one walk. A walk the caller may not read answers 404.
- `GET /screenwalks/feed.atom?limit=&type=` and `GET /screenwalks/<id>/feed.atom` give the newest events (`limit` 1 to 500, default 100), newest first, with the same ids. The entry's title and summary hold the event's words and the act's capacity, and its text content holds the event's JSON. A walk's record at its current revision is an entry of its own unless an event already carries that id, so a corrected registration appears as a new entry.

## Rights

Sign-in only: a Miadi token as `Authorization: Bearer`, or the sign-in cookie. A 401 carries `WWW-Authenticate: Bearer`. There is no anonymous reader. Rights are the portal's read rights (09): a steward, a reviewer, a facilitator of a circle of the walk's episode, or the person who registered the walk.

## Held

Who may listen by default, and whether the Portal publishes by itself, are Guillaume's to decide (jgwill/Miadi#1239). Every answer says so under `access.held`.

## Next steps, not built

- The narrower capability jgwill/Miadi#1244 proposes, `portal_followup` or a steward sub-scope ("factory's choice", not ruled there), so an agent works follow-ups without holding registration stewardship. Today the portal's read rights decide who acts on follow-ups.
- The attention query across walks (`?state=open&unclaimed=true`) for follow-ups, beside `GET /api/screenwalks/discoveries`.
- `spoken-report.added` and `short.registered`, each once its source is on main.
- A revision made by a registry act that logs nothing (relate, purpose, verify, transcript and the other structuring acts) shows only as the record's current revision. A revision log in the record would give each one its own event.
- A webhook or subscription door, a separate proposal (the issue rules it out of v1).
- A feed link on the walk's page, with the Portal page.
