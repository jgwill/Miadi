# @miadi/capture-client

Drive a recorder over HTTP from any process that does not own the device.

In the Miadi stack, this is the client side of evidence capture. A phone or a server owns the
microphone or camera and runs a capture service; this package lets a web page, an MCP tool or
a script start, pause and stop a take there, list takes, play them back, and register a
finished take with a registry. It speaks the canonical `/api/recordings` envelope and the
older **pixel dialect** (the Pixel Recorder's routes), normalizes both into one set of
shapes, and has no dependencies.

Layering:

```
@miadi/capture            capability, in-process, owns the device
  ▲
capture service           @miadi/capture-service, or the Pixel Recorder
  ▲
@miadi/capture-client     THIS — envelope + fetch, browser-safe
  ▲
UI panels, MCP tools, scripts
```

## Dialects — a choice, never a default

There is no default service and no default dialect. Constructing a client
without a `dialect`, or without a `baseUrl` (explicit or from the
environment), throws.

| operation | canonical | pixel |
|---|---|---|
| status | `GET /api/recordings/status` | `GET /status` |
| start / pause / resume / stop | `POST /api/recordings/<op>` | `POST /<op>` |
| list | `GET /api/recordings` | `GET /recordings` |
| audio | `GET /api/recordings/audio/:f` | `GET /audio/:f` (ranged) |
| register | `POST /api/captures` (configurable) | — |

Every answer normalizes to the same client-side shapes; malformed list entries
are dropped and **counted** (`ignoredCount`) — failure is never shaped like
success. Association (`compositions`) is a pixel-dialect concept: it never
rides the dialect-independent `TakeSummary`; callers who speak pixel read it
explicitly with `pixelCompositionsOf(rawEntry)`.

## Example

```ts
import { CaptureApiClient } from "@miadi/capture-client"

const recorder = new CaptureApiClient({
  baseUrl: "https://larix:8768",
  dialect: "pixel",
})
// or: new CaptureApiClient({ baseUrl: "http://hub:3335", dialect: "canonical" })

await recorder.start()
const status = await recorder.status()   // { state, filename, startedAt, segments }
const done = await recorder.stop()       // { ok, filename, durationSeconds, capture? }
const { takes, ignoredCount } = await recorder.list()
const url = recorder.audioUrl(takes[0].filename)
```

## Registering a capture

`register()` POSTs one capture record — filename, kind
(`audio | video | midi | other`), origin, uri, device, started_at,
duration_seconds, optional episode_path and/or composition — to
`{baseUrl}/api/captures`. The route is configurable (`registerRoute`) so a
service-side route rename can land separately.

The id law: a capture that already has an identity keeps it. Pass the
original `id` when registering or assigning later — the client sends it
verbatim and never mints a second name for the same take.

```ts
await client.register({
  id: take.id,                            // the original id, when it exists
  filename: "260704152457.m4a",
  kind: "audio",
  origin: "captured",
  uri: "file:///sdcard/Recordings/260704152457.m4a",
  device: "larix",
  started_at: "2026-07-04T19:24:57.000Z",
  duration_seconds: 42,
  episode_path: "2026-07-10-episode-122-chronicle-runtime",
})
```

Configuration: `MIADI_CAPTURE_URL` supplies the base URL when none is passed
(legacy name `MIADI_RECORDER_URL` still honored). There is no built-in
default URL.

## What this package refuses to own

Canonical record shapes belong to `@miadi/capture` (imported as types).
Association of a take to a composition or an episode belongs to the
composition store and `@miadi/inquiry-weave`. Registry records belong to
medicine-wheel's capture registry. This client only carries requests.
