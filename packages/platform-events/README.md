# @miadi/platform-events

What one Miadi platform installs to send events to another:

- **a composition delivered to an episode** (`miadi.composition.delivered`): the episode, the purpose in the composer's words, and the few files that carry the piece, hashed and sent together;
- **a mentor seat's steps** (`miadi.mentorship.*`, `miadi.mentee.*`, `miadi.mentor.*`), one CloudEvent at a time;
- **the resend** of everything a seat kept because its webhook did not take it. The receiver answers `duplicate` for what it already holds.

The events are checked here with the rules the receiver applies (`@miadi/hooks-core`), so a delivery the receiver would refuse is refused before it is sent. Spec: `rispecs/events/03-platform-deliveries.spec.md` in jgwill/Miadi.

## CLI

```bash
export MIADI_COMPOSITION_DIR=/home/gmusic/compositions-jamai
export MIADI_COMPOSITION_DELIVERY_URL=https://<miadi-host>/api/deliveries/compositions
export MIADI_COMPOSITION_DELIVERY_TOKEN=<token>

miadi-platform-events deliver --episode 44 --composition op-021-sens-partage \
  --purpose "the music right after the shared-meaning clip, for the film of Episode 44" \
  --label "Shared Spark" --composer JamAI --person Gérico \
  --file README.md --file op-021-sens-partage-partition.mp4 [--dry-run] [--print]

miadi-platform-events send event.json          # MIADI_MENTORSHIP_WEBHOOK_URL, _TOKEN
miadi-platform-events resend events.jsonl      # a mentor seat's kept events
```

A relative `--file` is read in `$MIADI_COMPOSITION_DIR/<composition>`. `--file path:role` sets the role. Otherwise it comes from the name: `README.md` is the readme, `ACCORDS.md` the chords, `.mp4` a video. `--print` shows the event and sends nothing. `--dry-run` sends the event alone, and the receiver checks it without keeping anything.

Exit codes: `0` delivered (`accepted` or `duplicate`), `2` usage, `3` refused by the receiver, `4` not reached or not configured.

## Library

```ts
import { buildCompositionDelivery, deliverComposition, postCloudEvent, resendEvents, readKeptEvents } from "@miadi/platform-events"
```

Node 20 or later (`fs.openAsBlob`, `fetch`, `FormData`). No dependency other than `@miadi/hooks-core`.
