# @miadi/capture-service

The recording service: `@miadi/capture`'s recorder and take library behind HTTP.

In the Miadi stack, this is where evidence capture runs as a service. A web page, an MCP tool
or a script drives it through `@miadi/capture-client`; it records the take, keeps it durable on
disk with its provenance, transcribes it on request, and registers one record per take with the
chronicle registry. The same service and routes run on a server or a phone; only the driver
changes.

```
UI panels · MCP tools · scripts
        ▲
@miadi/capture-client        envelope + fetch, register()
        ▲
@miadi/capture-service       THIS — HTTP over the core, deployable
        ▲
@miadi/capture               Recorder + TakeStore + CaptureDriver seam
        ▲
drivers                      file-import (reference) · termux (device-untested)
```

## Routes

Routes live under `/api/captures/*`.

| Verb | Route | Answer |
|---|---|---|
| start      | `POST /api/captures/start`           | `{success, filename, filepath, startedAt, context}` |
| pause      | `POST /api/captures/pause`           | `{success, segments}` |
| resume     | `POST /api/captures/resume`          | `{success, segment}` |
| stop       | `POST /api/captures/stop`            | `{success, filename, tlid, segments, durationSeconds, capture, belonging, registration}` |
| transcribe | `POST /api/captures/transcribe`      | `{success, filename, cached, transcription}` |
| status     | `GET /api/captures/status`           | canonical `RecorderStatus` + `{driver, takesDir, device, pendingRegistrations}` |
| list       | `GET /api/captures`                  | `{takes: [{filename, kind, sizeBytes, modifiedAt, hasProvenance, hasTranscription}]}` |
| audio      | `GET /api/captures/audio/<filename>` | the bytes; honors `Range:` (206/416) for a seeking player |
| describe   | `GET /`                              | service identity and the route table |

Refusals answer with their status (400/404/409/413/503) and the error's own
words in `{success: false, error}`.

`@miadi/capture-client`'s canonical dialect still uses `/api/recordings/*` for the control
routes (its `register()` already posts to `/api/captures`), so today a canonical-dialect client
reaches this service's registration route but not its control routes.

## Belonging — 0, 1, or 2, never demanded

`episode_path` and `composition` may be declared in the **start** body (frozen
into the take's context before anything else happens) or the **stop**
body (which wins field-by-field), or **neither**: the take registers as an
**inbox resident** — a complete resident awaiting the human's later choice,
not an error. Takes live under `MIADI_CAPTURE_INBOX`.

## Registration — one record, one registry

On stop the service POSTs one record to `{MIADI_CHRONICLE_MW_URL}/api/captures` through
`@miadi/capture-client`'s `register()` (the record travels verbatim, honoring
the id law). The wheel answers `{success, capture, provider}`; the client's
normalizer is indifferent to the exact envelope — verified against
`normalizeRegister`.

**Registration failure never loses the take.** The bytes and the `.take.json`
provenance sidecar are durable on disk before the registry hears one word. A
failed POST lands in `.pending-registrations.json` beside the takes (atomic
writes via `@miadi/node-service-kit`; a corrupt queue file is preserved aside,
never overwritten) and is retried at boot and via `flushPending()`. The status
route reports `pendingRegistrations` so a stuck queue is visible, not silent.

## Drivers

| Driver | Status | What it is |
|---|---|---|
| `file-import` | **REAL, tested** | The reference driver: "capture" by ingesting an existing audio/video/midi file (`import_path` in the start body). Deterministic, filesystem-only: it lets the full cycle run with no microphone. The imported file keeps its own extension, so kind inference stays honest. |
| `termux` | **BUILT, DEVICE-UNTESTED** | `termux-microphone-record` behind the seam, with the Pixel Recorder's command shapes (`-f <file> -l 0 -e aac -r 44100` / `-q` / `-i`). Argument arrays through `execFile`, no shell. The wait for the file to finish writing lives inside `stop()`. Command builders and process handling are unit-tested against a fake runner; **no Termux exists where this was built — the first run on a real device is still owed.** |
| video capture | **UNBUILT** | Not built yet. |

Joiners: `FfmpegSegmentJoiner` (`ffmpeg -y -f concat -safe 0 -i <list> -c copy`;
the command construction is tested, ffmpeg itself is not invoked in tests) and `ConcatSegmentJoiner` (byte concatenation — exact for the
reference cycle and raw formats; container formats need ffmpeg).

`decodeMonoF32(path, { sampleRate = 44100, maxSeconds = 1800 })` decodes any recording ffmpeg
reads to mono 32-bit float samples, which `@miadi/orpheus-measure/voice` reads for pitch.
`tempoOfSamples(samples, sampleRate)` and `probeTempo(path)` read the tempo in beats per
minute with `music-tempo`, the beat tracker gmtermux's BPM probe used. On six real takes they
read the same tempo it did, from identical samples.

`probeDurationSeconds(path)` measures how long a take plays with `ffprobe`
(Safari's fragmented MP4 records 0 in its movie header, so the header is not
read). It keeps each answer for the process, keyed by path, size and mtime, and
runs at most four probes at once. `assign` takes an optional `ceremony: { id, participation_id? }`, the
ceremony a take was recorded for, and writes it in the bundle's descriptor. It stores the measured duration in the
bundle's `capture.json`. The recorder's own `durationSeconds` is the time from
start to stop, pauses included, so it is not used for this.

## Transcription

Groq transcription behind a `Transcriber` interface:

- two calls per take, model `whisper-large-v3` — transcription (original
  language, default `fr`) then English translation;
- `Bearer $GROQ_API_KEY`, from the process environment or `~/.env`; no key →
  a plain 503, the take untouched;
- result cached as `<stem>.json` beside the take. Other readers depend on that name, and it is
  distinct from `<file>.take.json`;
  the same take is never sent twice (`force: true` overrides);
- the older `french`/`english` keys are kept in the sidecar (`english` always; `french` when
  the language is `fr`) alongside the parameterized `transcription`/`translation`.

## Configuration

| Env | Default | Meaning |
|---|---|---|
| `MIADI_CAPTURE_PORT` | `8770` | The service refuses to boot on 8768, the Pixel Recorder's port. |
| `MIADI_CAPTURE_HOST` | `0.0.0.0` | A capture service exists to be reached. |
| `MIADI_CAPTURE_INBOX` | `$MIADI_CHRONICLE_ROOT/capture-inbox`, else `~/.miadi/capture-inbox` | The take library and the inbox — one directory. |
| `MIADI_CHRONICLE_MW_URL` | `http://127.0.0.1:8040` | The chronicle wheel; registration POSTs to `{MIADI_CHRONICLE_MW_URL}/api/captures`. Read first; `MW_API_URL_OVERRIDE` / `MW_API_URL` are legacy fallbacks. |
| `MIADI_CAPTURE_DRIVER` | `file-import` | `file-import` or `termux`. |
| `MIADI_CAPTURE_DEVICE` | `os.hostname()` | The device identity, as it names itself. |
| `MIADI_CAPTURE_PUBLIC_URL` | `http://<local-ip>:<port>` | Base of the `uri` a registration carries. |
| `MIADI_CAPTURE_LANGUAGE` | `fr` | Original language for transcription calls. |
| `GROQ_API_KEY` | — (env or `~/.env`) | Absent → transcribe refuses plainly. |

Run: `miadi-capture-service` (bin) or `npm start`.

## Decisions

Behaviour this package had to decide:

1. **Inbox fallback without a chronicle root**: the default is under
   `$MIADI_CHRONICLE_ROOT`; when that variable is absent the service falls
   back to `~/.miadi/capture-inbox` rather than refusing to boot.
2. **The registration `uri`** is the service's own ranged-GET playback URL
   (`{public-url}/api/captures/audio/<filename>`) — the registry holds URIs,
   never bytes, and this is the URI at which the bytes answer.
3. **Belonging merge order**: the stop body wins field by field over the context frozen at
   start, because declaring at stop is the normal path.
4. **Assigning an inbox take later has no endpoint yet.** Whether assignment copies the bytes
   or re-points a URI is undecided, and a route would decide it by accident. Registration
   happens at stop. The original `id` passes through `buildRegistration`, so the upsert is
   ready once that is decided.
5. **Sidecar content**: the older keys plus parameterized fields (see Transcription).
6. **`GROQ_API_KEY` resolution order**: process environment first, then `~/.env`, so a
   deployment that injects the environment does not have to write a file.

## What is real vs. not

- **Real and tested**: the HTTP service, the file-import cycle end to end
  (start → stop → durable take + sidecar → one registration → list → ranged
  playback → transcription sidecar → cache), the durable registration queue,
  the belonging algebra, the port law, the traversal gate.
- **Built, device-untested**: the termux driver (no device here), the ffmpeg
  joiner (no ffmpeg invoked in tests), the live Groq transcriber (no live API
  calls in tests — the contract is exercised against a stub fetch).
- **Unbuilt**: video capture, and deployment on Android (supervision, boot, permissions,
  port).
