# 02 — Mentorship events

**Status:** the ingress is built in this change; what reads the `mentorship` inbox is not.

**Version:** 0.1.0

**Written:** 2026-11-16 by Mia (Claude Opus 5.5, eury, session `b7b4d16c-3fde-4338-8d41-56315aacc5dc`), at Guillaume's word: "the mentorship endpoint webhook that I will have Gaia's T8 deploy".

**Stands on:** `00-miadi-event-spine.rispec.md` and `01-factory-fact-subscriptions.spec.md` in this folder. Kin: `events.kin.md`.

## Desired outcome

A maintainer who sets a mentor seat beside another person's session follows that seat without sitting beside it. Each step the seat takes (it opened the mentorship, the mentee spoke, a turn ended, the seat supplied a page, sent an email, landed a commit) reaches the factory once, as a fact in the ledger the review and mail facts already use. The maintainer reads the mentorship as a sequence of facts on one trace per mentee session, and later chooses to be told of some of them where they already read the factory.

The outcome exists when these can be observed on gaia:

1. A seat with `MIADI_MENTORSHIP_WEBHOOK_URL` and `MIADI_MENTORSHIP_WEBHOOK_TOKEN` set emits `miadi.mentorship.opened`. The ledger holds one `mentorship.opened` fact from service `miadi-mentorship`, and `inbox/mentorship/` holds its envelope.
2. The seat resends the same event. The factory answers `duplicate` and the ledger holds no second fact.
3. Every fact about one mentee session carries `trace_id` `mentorship:session:<id>`.

## Current reality (2026-11-16)

- `claude/miadi-mentorship` 0.2.0 (jgwill/miadi-orchestration-kit, draft, not in the marketplace) emits ten event types as CloudEvents 1.0 in structured mode. `mentor-event.mjs` POSTs each envelope to `MIADI_MENTORSHIP_WEBHOOK_URL` with `content-type: application/cloudevents+json` and, when set, `Authorization: Bearer $MIADI_MENTORSHIP_WEBHOOK_TOKEN`. Any 2xx counts as delivered. Without a URL, events stay in the seat's `events.jsonl` (exit 4 names an undelivered event).
- On eury, the seat watching Jerry's op-021 fork (`3545c4b9`) has written 30 events locally since 2026-11-16 because no webhook exists.
- The factory ledger (`MIADI_EVENTS_DIR`, `/srv/miadi/events` on gaia) records `review.*` and `mail.received` facts through `@miadi/hooks-gateway`.

## Contract

### `POST /api/mentorship/events`

| | |
|---|---|
| auth | `Authorization: Bearer <MIADI_MENTORSHIP_WEBHOOK_TOKEN>`; compared as SHA-256 digests in constant time. Token unset → 503 for every request |
| body | one CloudEvent, `application/cloudevents+json` (or `application/json`), at most 32 KiB |
| `x-miadi-dry-run: 1` | verified and answered, nothing written |
| 202 | `{ state: "accepted", id, idempotency_key, attempts: 1, trace_id }` |
| 200 | `{ state: "duplicate", … }`, `id` is the first delivery's |
| 400 / 401 / 413 / 415 | not a mentorship event (with the reason) / bad token / too large / not JSON |

### The fact (`@miadi/hooks-core` 0.6.3, `normalizeMentorshipEvent`)

- `source: { kind: "service", service: "miadi-mentorship" }`
- `canonical_event`: the CloudEvent `type` without `miadi.`; one of the ten, all in `CANONICAL_EVENTS`
- `idempotency_key`: from the CloudEvent's `source` and `id`, which CloudEvents makes unique together
- `trace_id`: `mentorship:session:<id>` when `subject` is `session:<uuid>`, else `mentorship:<source>`
- `payload`: the CloudEvent, bounded to `specversion`, `id`, `type`, `source`, `subject`, `time`, `datacontenttype`, `data`
- `time` may be any moment in the past, because a seat resends what its webhook did not take. More than five minutes ahead of the factory's clock is refused.

### Consent

A mentee's words reach a fact only when the seat ran `mentee-watch --with-text`, which the plugin's skill allows only after the mentee agreed that the webhook's owner receives them. Without it, `mentee.said` and `mentee.turn_ended` carry ids, counts and times. The ledger is in the daily `/srv/miadi` backup, so anything that does arrive is kept.

## Deploying on gaia (T8)

1. Merge, build the app with the workspace's `@miadi/hooks-core` 0.6.3.
2. Generate a token and set it in the app's environment: `MIADI_MENTORSHIP_WEBHOOK_TOKEN=$(openssl rand -hex 32)`.
3. Restart the app and check the refusal without a token, then a dry run with it:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<miadi-host>/api/mentorship/events      # 401
   curl -s -H "authorization: Bearer $T" -H 'content-type: application/cloudevents+json' -H 'x-miadi-dry-run: 1' \
     -d '{"specversion":"1.0","id":"probe-1","type":"miadi.mentorship.opened","source":"gaia/t8/probe","time":"'"$(date -u +%FT%TZ)"'","data":{}}' \
     https://<miadi-host>/api/mentorship/events                                                          # 200, "dryRun":true
   ```

4. Give the seat its two variables (the URL of this route and the same token). The seat's next event is the first real fact.

## Not built here

- What reads `inbox/mentorship/`: a reception that writes one line to the maintainer (jgwill/Miadi#1024's `tell_mail.py`), or a page of the mentorship's facts on its trace.
- Subscriptions by a person to mentorship facts at their own address (spec 01 covers that for every fact).
- Replaying a seat's locally kept events: the seat has no resend command yet. Its `events.jsonl` lines are CloudEvents that can be POSTed one by one; the key makes a second post a duplicate.
