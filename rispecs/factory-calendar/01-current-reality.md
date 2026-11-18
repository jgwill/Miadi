# The factory's calendar: current reality

Measured 2026-11-18 by Mia for the Miadi Factory (session c06e9b53, the factory mail seat).

## The factory's account

- The factory is the person `node:agent:1793203576790:qed8et` "Miadi Factory" on the chronicle wheel. Its mailbox is miadi@jgwill.com, alias miadi@sanctuaireagentique.com.
- The account holds one credential on this host, the Google app password in `MIADI_SMTP_URL`. It reads mail over IMAP and sends over SMTP. It also opens the factory's own Google Calendar over CalDAV, at `https://www.google.com/calendar/dav/miadi@jgwill.com/events/`, with HTTP basic authentication. On 2026-11-18 a `PROPFIND` and a `REPORT` there both answered 207. The newer CalDAV address (`apidata.googleusercontent.com/caldav/v2/`) and the Calendar API refuse the same credential and ask for OAuth. Writing an event (`PUT`) has not been tried.
- On 2026-11-18 the factory's calendar held one event in the next ten days, Thursday's talking circle (UID `pu7f0dr9cul5ifgno5s0nsjiso@google.com`), with the factory's attendee line at `PARTSTAT=ACCEPTED`.
- An invitation reaches the factory as an email carrying a `text/calendar` part with `METHOD:REQUEST`. Factory mail uid 128 (2026-11-18 12:08 EST, from Guillaume) is the first one received. The copy delivered to the mailbox names the attendee `miadi@jgwill.com`, while the organizer's own event lists `miadi@sanctuaireagentique.com`. Google treats both as the same attendee.
- `mail.received` (`@miadi/hooks-core` 0.6.2) records that message with the attachment name `invite.ics`. It carries none of the event: no UID, no time, no organizer.

## Answering an invitation: built 2026-11-18

`skills/miadi-factory-mail/scripts/answer_invitation.py --uid <n> --accept|--tentative|--decline` sends an iCalendar REPLY (RFC 5546, carried by mail as RFC 6047) from the factory's attendee address to the organizer. It refuses, dry run included, in three cases:
- the sender is not authenticated (`sender_auth.py`), or the organizer is not the sender;
- the message holds no invitation;
- no attendee of the invitation is a factory address.

On Guillaume's word it accepted uid 128. The organizer's event showed `miadi@sanctuaireagentique.com: accepted` at 18:12:57 UTC, read from another attendee's copy of the same event.

## The other calendar tools on this host act as other people

- The claude.ai Google Calendar connector of this host is signed in as ava@jgwill.com. Ava's calendar shows her own events, and the events she is invited to, with every attendee's answer.
- The `gws` command (skills `gws-calendar`, `gws-calendar-agenda`, `gws-calendar-insert`) is authorized by OAuth as jeanguillaume@jgwill.com, with the calendar scope.
- Neither acts as the factory. An answer given through either one is Ava's or Guillaume's. The factory's own calendar is the CalDAV one above.

## The connector drafts a meeting and nothing follows

`prepare_calendar_event` in `@miadi/connector` (live, needs contribute) records a `calendar_event_draft` with a title, a start, an end, attendees, an agenda and references, then returns an `.ics` text. "Nothing is put on anyone's calendar: a person adds it." Nothing in Miadi reads these drafts afterwards. The kind is listed in `packages/connector/src/records.ts` and nowhere else.

## A ceremony has no planned time

A ceremony on the wheel (`CeremonyLog`, `@medicine-wheel/ontology-core`) has:
- `timestamp`: the moment it was opened;
- `type`, `direction`, `intentions` and `participants`;
- `circle_id`, and its episode binding (`episode_path`, `episode_number`);
- for a closing, `closes`.

`CeremonyGuidance.timeline` is free text. No field holds a ceremony's planned start or end, and none names a calendar event. So a ceremony can say when it opened, not when it meets.

## What happened on 2026-11-18

- Guillaume's invitation for Thursday 19 November, 10:00 to 10:30 EST, "Talking circle — inquiries that go on the web page, and the T10 pilot", carries an agenda and the addresses of two ceremonies, where the two Guillaume Coder posts wait for approval. It has no location and no meeting link.
- No ceremony was opened on the wheel for the meeting itself. The four ceremonies opened since 16 November are about other things.
- The circle where both posts wait is the Guillaume Coder Page circle (`miadi-circle://circle:1790787727155:2slscw`), facilitated by Guillaume.

## Circles already named for events

The SharedSpark Events Circle (`miadi-circle://circle:1794690383856:gtxuhn`) was opened on 2026-11-14 with Guillaume as facilitator. Its members are Jerry, gmusic, Mia, Miette and Mino-Bimaadizi-Daa, and it holds one east ceremony. A circle can already be the place where events are talked about. Nothing ties it to a calendar.

## What Guillaume has said

- 2026-11-13: "We could probably have a calendar inside of the factory, but you know, I'm talking about the future phases because it's going to be important that they are there."
- The repository's `AGENTS.md`, "Calendar events and live timeline of Miadi Factory's actions" (status: ahead, nothing started, 2026-10-28):
  - a calendar within miadi@sanctuaireagentique.com for events relating to the factory's actions;
  - the STC process, where a resolution is delayed until a planned calendar event;
  - a Facebook Event whose wall shows what is maintained in the calendar, with the users who want it invited;
  - perhaps a relation from a person's profile to their Google account;
  - the events available on his Author's Desk.
- 2026-11-18: "drafting Rise Framework for calendar events so that you can manage calendar and their relation to talking circles etc. should be proposed specs".
