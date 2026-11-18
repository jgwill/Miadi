# STATUS

## What is built

- `skills/miadi-factory-mail/scripts/answer_invitation.py` (2026-11-18): the factory answers an invitation by iCalendar REPLY, for its own attendee line, to an authenticated organizer, on a person's word. First use: it accepted factory mail uid 128 for Guillaume's talking circle of 19 November, and the organizer's event showed it accepted at 18:12:57 UTC.
- Verified 2026-11-18: the mail credential reads the factory's own Google Calendar over CalDAV (`www.google.com/calendar/dav/miadi@jgwill.com/events/`, 207). Thursday's event is there, accepted.

## What is not yet

- Writing an event over CalDAV, and whether Google then invites its attendees.
- Guillaume's approval of `SPEC.md`, and his choices CD1 to CD6.
- The invitation field on `mail.received` (`@miadi/hooks-core`).
- The planned meeting on a ceremony, upstream in jgwill/medicine-wheel.
- Planning a meeting in the ceremony room, and the facilitator's act that sends the invitation.
- `prepare_calendar_event` drafts that name a ceremony and are read afterwards.
- The calendar facts in the ledger.
- An episode that holds this specification in its `rispecs:` list.
