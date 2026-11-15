# package `@miadi/receptions`

Prepared receptions: a record names the event it expects and what was prepared for it, and a
subscriber of the event gateway records or offers when that event arrives. Zero dependencies. It
reads hooks-core envelopes as plain JSON.

## How to work here

- **An event never decides what is done.** The file, the command and the offered session are in the
  reception, written by its preparer before the event exists. Nothing from an event is passed to a
  command as an argument or to a shell. Keep it that way in every new act.
- **`start` is refused in `parseReception`.** Starting an agent on an event is RC4 of the design
  and is not built. For `mail.received` it waits on the sender's authentication, jgwill/Miadi#1015.
  Do not add it without that issue's gate and RC5 (Jev before anything that starts an agent).
- **Every step is idempotent by the store's ledger** (`reception`, `event_key`, `step`). A new act
  is a new step name in `act.ts`, done once, tried `MAX_ATTEMPTS` times, then given up and told.
- The package is not published. Its npm name waits on Guillaume
  (`missions/held/B.md` in the staged folder named under Relations). The service runs it from this
  checkout: `npm run build` here, then `systemctl --user restart miadi-receptions`.
- Tests: `npm test`. They use fake actors, a real child process for the command, and a local HTTP
  server for the offer. No mailbox and no Miadi site is called.

## Relations

`README.md` is published with the package, so it describes behaviour and configuration only.
Convention: jgwill/Miadi#685.

- jgwill/Miadi#1024: this package, `mail.received` in `@miadi/hooks-core`, and the mail service
  `skills/miadi-factory-mail/scripts/mail_events.mjs`.
- jgwill/Miadi#1022: prepared sessions, what `offer` makes (`app/api/tide/prepared/route.ts`).
- jgwill/Miadi#1015: the sender's authentication and the reply gate. Not here.
- jgwill/Miadi#995: the ledger and the subscriber inboxes (`@miadi/hooks-gateway`).
- The design: `reception.md` (RC1 to RC6) in
  `_staging_for_new_episodes/who-reads-a-session-before-it-exists-261114/` of the chronicle
  repository on gaia. Built here: RC1, RC2, RC3 through the prepared sessions API, RC6. Not built:
  RC4 (start) and RC5 (Jev's gate).
- Units: `scripts/ops/etc/miadi-receptions.user.service` and
  `scripts/ops/etc/miadi-mail-events.user.service`.
- A review event can be expected too: add `{ name: "receptions", events: ["review.created"] }` to
  `SUBSCRIPTIONS` in `lib/factory-events.ts`. Not done: that file belongs to the review ingress.
