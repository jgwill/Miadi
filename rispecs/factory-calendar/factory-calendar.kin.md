# The factory's calendar — kin

> Speaks for `./SPEC.md`.

## Who I am, where I come from

The specification of how the factory keeps events. An event is a calendar event, a ceremony in a talking circle and an episode, naming each other. It was written from Guillaume's request of 2026-11-18, made after the factory accepted its first invitation (factory mail uid 128, Thursday's talking circle). It also carries the "Calendar events and live timeline" intention that has waited in the repository's `AGENTS.md` since 2026-10-28.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's words of 2026-11-13 and 2026-11-18, and the `AGENTS.md` FUTURE section | came from | this conversation; jgwill/Miadi `AGENTS.md` | A calendar inside the factory, its relation to talking circles, a public event wall, resolutions waiting for a planned event |
| The factory's Google Calendar, over CalDAV with `MIADI_SMTP_URL` | we rely on | `www.google.com/calendar/dav/miadi@jgwill.com/events/` | The factory's own calendar, with the credential it already holds. It is Google's older door: keep reading it, and plan for the API road if Google retires it |
| `skills/miadi-factory-mail/` (`answer_invitation.py`, `sender_auth.py`) | we extend | jgwill/Miadi | The built part. Invitations are answered there, and only for the factory's own attendee line |
| jgwill/Miadi#1015 (the factory answers its email) | we rely on | jgwill/Miadi | The gate (permission, authenticated sender, Jev) before the factory answers without a person's word |
| `@miadi/hooks-core` `mail.received` | we extend | jgwill/Miadi `packages/hooks-core` | The invitation field, bounded like `authentication`, never the description's text |
| `@miadi/receptions` | we rely on | jgwill/Miadi `packages/receptions` | A reception expects an invitation and writes it to the ceremony. Its npm name waits on Guillaume |
| `@medicine-wheel/ontology-core` `CeremonyLog` | we rely on | jgwill/medicine-wheel `src/ontology-core` | The planned meeting is a field there. Issue there first, then release, then bump here |
| `@miadi/connector` `prepare_calendar_event` | we extend | jgwill/Miadi `packages/connector` | Its draft becomes the facilitator's act, and gains a reader |
| `rispecs/events/` (fact subscriptions, Episode 548) | walks beside | jgwill/Miadi | Calendar facts are facts like the others, readable by a subscriber who is not a person. Its kin names "the factory's calendar and event wall" |
| The Page post approval path (jgwill/Miadi#642) | walks beside | `lib/page-post.ts`, the ceremony room | The public face of an event (a Facebook event or page post) passes through it, spoken and approved in the event's ceremony |
| The Guillaume Coder Page circle, the SharedSpark Events Circle | first cases | the chronicle wheel | Where Thursday's circle and the SharedSpark events would be planned |
| `@miadi/reference-ui` | holds a decision | jgwill/Miadi `packages/reference-ui` | An address for a calendar event (CD1) |
| Guillaume | holds decisions | — | CD1 to CD6, and approving this specification before anything beyond section 2 is built |

## Harmony

The ceremony is the place, and the calendar is the time. The specification never lets the calendar be the only place an event lives. An event is planned on the ceremony first, and the invitation carries the ceremony's address, so whoever opens the invitation is led to the circle where the event is talked about.
