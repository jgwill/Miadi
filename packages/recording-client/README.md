# @miadi/recording-client

HTTP access to a recording service — the canonical `/api/recordings` envelope,
the **pixel dialect** gmtermux's Pixel Recorder serves today, and a
dependency-free fetch client that normalizes both into one set of shapes.

Layering (the voice-stack pattern, capture-side):

```
@miadi/recording          capability, in-process, owns the microphone
  ▲
recording service         gmtermux Pixel Recorder today; hub routes later
  ▲
@miadi/recording-client   THIS — envelope + fetch, browser-safe
  ▲
UI panels, MCP tools, scripts
```

## Dialects

| operation | canonical (hub) | pixel (gmtermux today) |
|---|---|---|
| status | `GET /api/recordings/status` | `GET /status` |
| start / pause / resume / stop | `POST /api/recordings/<op>` | `POST /<op>` |
| list | `GET /api/recordings` | `GET /recordings` |
| audio | `GET /api/recordings/audio/:f` | `GET /audio/:f` (ranged) |

Every answer normalizes to the same client-side shapes; malformed list entries
are dropped and **counted** (`ignoredCount`) — failure is never shaped like
success.

## Example

```ts
import { RecordingApiClient } from "@miadi/recording-client"

// Talks to the local gmtermux Pixel Recorder out of the box:
const recorder = new RecordingApiClient()
// or: new RecordingApiClient({ baseUrl: "https://larix:8768" })
// or: new RecordingApiClient({ baseUrl: "http://hub:3335", dialect: "canonical" })

await recorder.start()
const status = await recorder.status()   // { state, filename, startedAt, segments }
const done = await recorder.stop()       // { ok, filename, durationSeconds, capture? }
const { takes, ignoredCount } = await recorder.list()
const url = recorder.audioUrl(takes[0].filename)
```

Configuration: `MIADI_RECORDER_URL` (default `https://127.0.0.1:8768`).

## What this package refuses to own

Canonical record shapes belong to `@miadi/recording` (imported as types).
Association of a take to a composition or an episode belongs to the
composition store and `@miadi/inquiry-weave`. Registry records belong to
medicine-wheel's recording registry. This client only carries requests.
