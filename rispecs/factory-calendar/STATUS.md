# STATUS

## What is built

- `skills/miadi-factory-mail/scripts/answer_invitation.py` (2026-11-18): the factory answers an invitation by iCalendar REPLY, for its own attendee line, to an authenticated organizer, on a person's word. First use: it accepted factory mail uid 128 for Guillaume's talking circle of 19 November, and the organizer's event showed it accepted at 18:12:57 UTC.
- Verified 2026-11-18: the mail credential reads the factory's own Google Calendar over CalDAV (`www.google.com/calendar/dav/miadi@jgwill.com/events/`, 207). Thursday's event is there, accepted.
- `skills/miadi-factory-mail/scripts/read_calendar.py` (2026-11-19): the factory lists the events of its own calendar over CalDAV, read-only (it sends only `REPORT`), with the factory's answer and the relation lines of section 1, never the description's text. `--state FILE` reports what was added, changed or removed since the last run over the same window. `test_read_calendar.py` (9 tests, no network) covers folded lines, escapes, a quoted parameter holding a colon, all-day and repeating events, one occurrence, a failed part, the change detection, and that the script can only read. Read back on 2026-11-19 at 14:30 UTC: one event in the next 14 days, Thursday's talking circle, factory `ACCEPTED`, 4 attendees.

## What moves without Guillaume, and what waits on him

Read on 2026-11-19 at 14:28 UTC by a branch of the factory mail seat (`ep548-261119-fork-01-factory-calendar`, team T2, Episode 548), opened at Guillaume's request "in the most recommended team for starting the work now". The test for each item: whether it can be undone without asking anyone, whether it names something, and whether it reaches a person or another repository.

| item | moves without him? | why |
|---|---|---|
| CD1, the address of a calendar event | **waits** | It is a name in `@miadi/reference-ui`'s grammar, and names are his. Meanwhile every record names an event by its iCalendar `UID`, with `RECURRENCE-ID` for one occurrence, as section 1 already says. Nothing built here has to change when he chooses. |
| CD2, the road | **the read half moves; the write half waits** | Reading the factory's own calendar over CalDAV uses the credential it already holds. It is read-only, sends nothing and grants nothing new, so it is built now. Writing an event (CalDAV `PUT`), sending invitations (iMIP `REQUEST`) and a new OAuth grant for the Calendar API change a calendar or reach people, so they wait on him and on D14. |
| CD3, who organizes an event the factory prepares | **waits** | It decides whose calendar holds the event and whose mailbox receives the answers. It matters only once the factory sends invitations, which waits on CD2's write half. Nothing to build before then. |
| CD4, the planned meeting on a ceremony | **waits** | Its field name and shape are a change in jgwill/medicine-wheel (`@medicine-wheel/ontology-core`). An issue and a release there are his to start. The issue is drafted below so it is ready when he says. |
| CD5, answering invitations without a person's word | **waits** | It gives the factory authority to answer for itself. That is consent, and the gate of jgwill/Miadi#1015 it would rest on (permission, Jev's score) is not built. Until both, `answer_invitation.py` sends on a person's word. |
| D14, one test event written and removed | **waits** | It writes to and deletes from the factory's calendar. It runs only when Guillaume says so. |
| CD6, the names of the calendar facts | **waits** (not asked, but section 7 needs it) | Detecting what changed in the calendar needs no name, and is built (`read_calendar.py --json --state`). Recording it in the event ledger needs an event name and a service name in `@miadi/hooks-core`, which are names. The fact is drafted below. |

### Draft for CD4: the issue in jgwill/medicine-wheel (not opened)

> **A ceremony can carry the meeting it is planned for**
>
> *Context.* `CeremonyLog` (`src/ontology-core/src/types.ts`) records `timestamp`, the moment a ceremony was opened, and nothing about when it meets. `CeremonyGuidance.timeline` is free text. Miadi's proposed factory calendar (rise://jgwill/Miadi/rispecs/factory-calendar/SPEC.md, section 5) plans a meeting on the ceremony first and builds the calendar invitation from it.
>
> *Desired state.* An optional `planned` field on `CeremonyLog`: `{ start, end, time_zone, place?, call?, calendar_uid?, sequence?, organizer?, answers?: [{ person_id?, email, answer, at }] }`, ISO 8601 times with offsets, an IANA time zone, and the iCalendar `UID` and `SEQUENCE` of the event when one exists. Readers that do not know the field ignore it.
>
> *Action steps.* Add the type and its validation in `ontology-core`; carry it through the wheel's ceremony routes and `@medicine-wheel/client`; release the suite; Miadi bumps and reads it.
>
> *Related.* jgwill/Miadi#1015 (the factory answers its email), rise://jgwill/Miadi/rispecs/factory-calendar/SPEC.md.

### Draft for CD6: a calendar change as a fact on the event path (not built)

It follows `mail.received` (jgwill/Miadi#1024), so it is built in the same three pieces, once the names are chosen.

- **What already exists.** `read_calendar.py --json --state FILE` prints each change as one JSON object: `{"change": "added"|"changed"|"removed", "event": {...}}`, and `fields` and `before` for a change. A first run prints `{"state": "started", "events": N}` and reports nothing, the way the mail service first starts after the newest message.
- **The producer.** A `calendar_events.mjs` beside `mail_events.mjs`:
  - it runs `read_calendar.py --json --state` on a timer, over a fixed window;
  - it keeps its state in `/srv/miadi/events/producers/<service>/`, as `factory-mail` does;
  - it hands each change to `receiveEnvelope` (`@miadi/hooks-gateway`), with the ledger and the subscribers' inboxes.
  It needs a user unit beside `scripts/ops/etc/miadi-mail-events.user.service`.
- **The fact.** A normalizer in `@miadi/hooks-core` beside `normalizeMailEvent`, bounded the same way. The payload:
  - `calendar`, the login;
  - `uid` and `recurrence_id`;
  - `sequence`;
  - `change`, and `fields` for a change;
  - `start`, `end`, `status`;
  - `organizer`, `factory_answer` and `attendees`, a count, never addresses;
  - `relations`: the ceremony, circle, episode and closing lines.

  The description's text never travels, like a mail's body. The rest:
  - `trace_id`: `calendar-event:<uid>`, so every fact about one event shares a trace, as one mail thread does;
  - the idempotency key: derived from the calendar, `uid`, `recurrence_id` and the object's etag, so one version of an event is one fact however often it is read;
  - `source`: `{ kind: "service", service: <name> }`.
- **What waits on the name (CD6).**
  - The service name: `factory-calendar` is the obvious reading, beside `factory-mail`.
  - The event name: either one event, `calendar.event.changed`, that carries `change`, or three, `calendar.event.added`, `.changed` and `.removed`. One event keeps the receptions' conditions on one `path`.
  - Whether answers that come back to a factory-organized event are their own fact. That belongs to section 3, so it also waits on CD2's write half.
- **What it makes possible.** A reception (`@miadi/receptions`) can then expect "an event of the factory's calendar that names this ceremony" (`relations.ceremony`) or "an event that moved" (`change` with `fields` holding `start`). It writes that into the ceremony as the factory's turn (spec section 2). Its conditions take the same `path` and `equals` it already takes for `mail.received`.

## What is not yet

- Writing an event over CalDAV, and whether Google then invites its attendees.
- Comparing across a moving window: `--state` compares only runs over the same `--from`/`--to`. A producer that runs daily uses a fixed window today.
- Guillaume's approval of `SPEC.md`, and his choices CD1 to CD6.
- The invitation field on `mail.received` (`@miadi/hooks-core`).
- The planned meeting on a ceremony, upstream in jgwill/medicine-wheel.
- Planning a meeting in the ceremony room, and the facilitator's act that sends the invitation.
- `prepare_calendar_event` drafts that name a ceremony and are read afterwards.
- The calendar facts in the ledger.
- An episode that holds this specification in its `rispecs:` list.
