# 03 — Events between platforms: deliveries and mentorship both ways

**Status:** built in jgwill/Miadi#1047 for a composition delivered to an episode and for mentorship events
received by the factory. What is named under "Next" is not built.

**Version:** 0.1.0

**Written:** 2026-11-16 by Mia (Claude Opus 5.5, eury, session `b7b4d16c-3fde-4338-8d41-56315aacc5dc`), at Guillaume's word, from the day op-021 was composed by Jerry's atelier for the film of Episode 44 (`miadi-chronicle://44`).

**Stands on:** `00-miadi-event-spine.rispec.md`, `01-factory-fact-subscriptions.spec.md`, `02-mentorship-events.spec.md`. Held by Episode 548 (`miadi-chronicle://548`), threads PT3 and PT4, and Episode 256 (`miadi-chronicle://256`), the musical composition agent.

## Desired outcome

Two platforms that work together exchange what they make as facts, with one small package each side can
install. A composer's platform delivers a finished piece to an episode of another platform in its own
words, and the episode receives it whole. A mentor seat's steps reach the platform of the person who asked
for the mentorship, in either direction: Guillaume follows Jerry's sessions today, and a musical
composition agent can mentor Guillaume's sessions later with the same events.

Guillaume's words, 2026-11-16:

> he would have to implement something on his musical platform that when he decide to deliver a musical composition, he can choose an episode. He chooses, you know, the minimal amount of files that correspond to delivering a musical composition, and then his platform calls the webhook.

> So we need to conceive something that's going to be reusable, packageable and distributable.

The outcome exists when, on gaia after deployment:

1. From eury, `miadi-platform-events deliver --episode 44 --purpose "…" --composition op-021-sens-partage --file README.md --file op-021-sens-partage-partition.mp4` answers `accepted`, and `/srv/miadi/deliveries/44/op-021-sens-partage--<id>/` holds the two files and `delivery.json`, with the same sha256 as on eury.
2. The same command again answers `duplicate` and rewrites nothing.
3. The `deliveries` inbox holds one `composition.delivered` fact on trace `miadi-chronicle:44`.

## Current reality (2026-11-16)

- op-021's score video reached Episode 44 by hand: Sugi copied `op-021-sens-partage-partition.mp4` from Jerry's home into `music/op021-sens-partage-261116/` of the vessel, wrote a README, and committed (`9075ee04`).
- `claude/miadi-mentorship` 0.2.0 kept 30 events on eury because no endpoint took them (spec 02).
- The factory records `review.*` and `mail.received` facts, received from services on gaia. No platform outside gaia sends facts.

## The three parts

| part | side | what it does |
|---|---|---|
| `@miadi/hooks-core` 0.6.3 | both | names `composition.delivered` and the ten mentorship events; `normalizeCompositionDelivery`, `normalizeMentorshipEvent`: the sender checks with the rules the receiver applies |
| `@miadi/platform-events` 0.1.0 | sender | `buildCompositionDelivery`, `deliverComposition` (multipart), `postCloudEvent`, `resendEvents`; CLI `miadi-platform-events deliver | send | resend` |
| Miadi routes | receiver | `POST /api/deliveries/compositions`, `POST /api/mentorship/events` |

### A delivery

- **The event:** `miadi.composition.delivered`, with `data`:
  - `episode`: `44`, `ep44` or `miadi-chronicle://44`
  - `purpose`: what the episode wants it for, in the composer's words
  - `words`: optional, verbatim
  - `composition`: `slug`, `title`, `label`, `composer`, `person`
  - `files[]`: `name`, `bytes`, `sha256`, `media_type`, `role` (`readme`, `audio`, `video`, `score`, `midi`, `chords`, `image`, `other`). At most 12 files.
- **The request:** one `multipart/form-data`, with the field `event` and one `file` part per file under its declared name.
- **The receiver:**
  - keeps the files only if each declared file arrived once, at its size and sha256, and nothing else did;
  - writes them whole into `MIADI_DELIVERIES_DIR/<episode>/<slug>--<id>/` with `delivery.json`;
  - records the fact with `stored` set to that folder, and hands it to the `deliveries` inbox.
- **What the receiver does not do:** it never writes into the chronicle vessel. The vessel is a shared git tree, so placing a delivery there stays a person's or a seat's act. They place it from the inbox, as Sugi did by hand.

### Mentorship both ways

The events are the same in both directions. What changes is who runs the receiver:

- **Guillaume follows Jerry:** the seat on eury posts to Miadi's `/api/mentorship/events` (spec 02).
- **A composition agent mentors Guillaume:** the agent's seat sends with `miadi-platform-events send`, or with the kit's `mentor-event.mjs`, to the same route. The `source` names the agent's platform.
- **Jerry receives mentorship on his own platform:** his platform runs a receiver. That is `@miadi/hooks-gateway`'s HTTP ingress, or a Miadi deployment of these routes.

### Where an agent's compositions live

| variable | side | meaning |
|---|---|---|
| `MIADI_COMPOSITION_DIR` | sender | the folder where this agent's compositions live, one folder per composition. It already exists in `/opt/binscripts/etc/bash_env_common` for gmtermux (`compositions-nyro` on the phone). For Jerry's atelier on eury it is `/home/gmusic/compositions-jamai`. `deliver` reads relative `--file` paths in `$MIADI_COMPOSITION_DIR/<slug>` |
| `MIADI_COMPOSITION_DELIVERY_URL`, `MIADI_COMPOSITION_DELIVERY_TOKEN` | sender | the receiver's route and its token |
| `MIADI_COMPOSITION_DELIVERY_TOKEN`, `MIADI_DELIVERIES_DIR` | receiver | the token it accepts; where deliveries are kept (default `/srv/miadi/deliveries`) |

The eury studio reads shelves under `MIADI_STUDIO_DIR`, and Jerry's `compositions-jamai` is not one of them (jgwill/eury#21, Q1). Proposal for that repository, not built here: `MIADI_STUDIO_SHELVES="jamai-atelier=/home/gmusic/compositions-jamai"`, extra shelves named by folder. An agent's `MIADI_COMPOSITION_DIR` would then be both the folder it delivers from and a shelf the studio opens.

## Next

- **`melody.published`.** Jerry asked on 2026-11-16, in his fork of the op-021 session, that people be told when JamAI publishes a melody. `jamai-publish-melody` would send it after publishing, and subscribers receive it once spec 01 is built. This is PT4's first external audience.
- **A reception for the `deliveries` inbox.** It places a delivery in its episode vessel and commits it by name, or tells the episode's keeper.
- **A resend command in `claude/miadi-mentorship`.** Today `miadi-platform-events resend <events.jsonl>` does it.
