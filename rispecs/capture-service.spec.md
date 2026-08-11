# Capture Service
## RISE Specification — The Deployable That Wraps the Capture Core

**Component Purpose**: Specify the `capture-service` — a deployable that puts the `@miadi/capture` core (Recorder + TakeStore + CaptureDriver seam) behind HTTP, runs on both the gaia server and the Android device, and registers every take with the chronicle's registry — so recording stops depending on gmtermux's survival.

**Nature of this spec**: **Spec-only. No code exists.** Where an implementation is named below it is named as UNBUILT. The working implementations that exist today live in gmtermux and are lifted **by specification, never by import** — the contracts are written here so the capability survives gmtermux's retirement.

**Status**: 🌱 Specified — vocabulary law in force (`./capture-vocabulary.spec.md`); drivers unbuilt; Android deployment UNKNOWN-HOLD (§7).

---

## 🪶 Provenance

| Anchor | Where |
|---|---|
| Episode 318 | `/srv/miadi/episodes/miadi-chronicle/2026-08-09-episode-318-a-folder-is-a-composition-the-capture-service-the-code-cannot-yet-hold/` |
| Recording-wave PDE vessel | `.pde/2608081235--0fd1989f-6772-44ee-9ac5-5c1b9e44e5fe/` on `miadisabelle/workspace` main (steered, not re-decomposed) |
| The confession | commit `29673b6c` — top of `/a/src/Miadi/packages/composition/README.md` |
| Session | `mia-day-04-6ecefe22`, 2026-08-09 |

---

## 1. Shape

```
UI panels · MCP tools · forgewright (client only) · scripts
        ▲
@miadi/capture-client        envelope + fetch, browser-safe, gains register()
        ▲
capture-service              THIS — HTTP over the core, deployable
        ▲
@miadi/capture               Recorder + TakeStore + CaptureDriver seam, in-process
        ▲
drivers                      device-specific, UNBUILT (§2)
```

The service wraps the core behind HTTP verbs:

| Verb | Route (per the vocabulary law, §8) | Core call |
|---|---|---|
| start | `POST /api/captures/start` | `Recorder.start(context)` — context frozen here, the Songbird rule |
| pause | `POST /api/captures/pause` | `Recorder.pause()` |
| resume | `POST /api/captures/resume` | `Recorder.resume()` |
| stop | `POST /api/captures/stop` | `Recorder.stop()` → TakeStore → registration (§4) |
| transcribe | `POST /api/captures/transcribe` | the Groq contract (§3) |
| status / list / audio | `GET` per `CANONICAL_ROUTES` shape | `Recorder.status()`, TakeStore list, ranged GET |

The service runs on **both hosts**:

- **gaia server** — captures at the desk, beside the chronicle.
- **Android device (Termux)** — captures in the world, where the takes actually happen.

Same service, same routes, different drivers.

## 2. Drivers — Named as UNBUILT

The CaptureDriver seam already exists in the core. The drivers do not:

| Driver | Status | Working ancestor (lifted by specification, never by import) |
|---|---|---|
| `termux-microphone-record` | **UNBUILT** | gmtermux's recorders (`web/pixel/recorder.js` and its drifted twin) |
| ffmpeg segment joiner | **UNBUILT** | gmtermux's join path |
| video capture | **UNBUILT** | none — new ground, kind `video` per the vocabulary law |

The only working capture implementations today live in gmtermux. gmtermux is being retired, not imported. What crosses over is contract, not code.

## 3. The Groq Transcription Contract

Written here so the capability survives gmtermux's retirement. The working ancestor is `web/pixel/transcription.js`; this section is its contract, extracted whole:

- **Two calls per take**, model `whisper-large-v3`:
  1. **Transcription** (original language) — `POST https://api.groq.com/openai/v1/audio/transcriptions`, multipart form: `file`, `model`, `language` (e.g. `fr`).
  2. **Translation** (English) — `POST https://api.groq.com/openai/v1/audio/translations`, multipart form: `file`, `model`.
- **Auth**: `Authorization: Bearer $GROQ_API_KEY`, read from `~/.env`. No key → the verb refuses with a plain message; the take is untouched.
- **Sidecar**: the result is cached as `<stem>.json` beside the audio file (`filepath` with its extension replaced by `.json`), so the same take is never sent twice. **This is the convention forgewright already reads** — the sidecar name is load-bearing and does not change.
- The transcription sidecar (`<stem>.json`) and the provenance sidecar (`<file>.take.json`) are **different files with different jobs**; neither replaces the other.
- A transcript is a **derived** artifact (origin `derived` per `@miadi/episodic-memory-schema`); the take it derives from stays `captured`.

## 4. Registration — One Record, One Registry

On **stop** — or on later assignment from the inbox — the service POSTs **one record** to `{MW_API_URL}/api/captures` (route per the vocabulary law §8):

| Field | Content |
|---|---|
| `filename` | the take's final filename |
| `kind` | `audio \| video \| midi \| other` |
| `origin` | `captured \| derived \| authored` |
| `uri` | where the bytes live — the registry holds URIs, never bytes |
| `device` | the device identity, as it names itself |
| `started_at` | ISO instant, from the frozen start |
| `duration_seconds` | from provenance |
| belongings | **0, 1, or 2** of `episode_path`, `composition` — the belonging algebra, never demanded |

Registration **honors the id law** (vocabulary §6): the id minted at first registration is permanent; later assignment is a POST upsert carrying that original id, never a re-derivation.

**Client duties:**

- `@miadi/capture-client` **gains `register()`** — the one write it needs to speak this section.
- **forgewright stays a GET-only reader by its spec-11 vow.** It never registers, never writes; it triggers capture only as a **client of this service** — a button that calls `start`, nothing more.

## 5. The Inbox

Unassigned takes are residents, not errors (vocabulary §5). They live under a named environment variable:

> **Proposal** (marked as proposal, not law): `MIADI_CAPTURE_INBOX`, defaulting to a directory under `$MIADI_CHRONICLE_ROOT` — e.g. `$MIADI_CHRONICLE_ROOT/capture-inbox/`. The name and default await the human's word.

**The open assignment question, stated so nobody resolves it by accident:**

When an inbox take is assigned a belonging, does assignment —

1. **COPY bytes** into the episode vessel — the core store's model: "association happens elsewhere, later, by copy," and deleting a take never reaches the copies an association made; **or**
2. **RE-POINT a URI** — the registry model: the record's `uri` and belonging fields update, the bytes stay where they landed?

Both models are internally coherent. Copy gives episode vessels self-contained bytes; re-point gives one canonical byte-home and cheap assignment. **Undecided.** The id law holds under either — identity never depends on where the bytes sit.

## 6. The Strangler Condition

Verbatim, as a rule:

> **gmtermux capture keeps running until the capture-service records its first real take. Nobody loses the ability to record during the transition.**

No cutover date, no flag day. The condition is an event — the first real take through this service — and until it happens, the pixel prototype stays up and untouched.

## 7. Android Deployment — UNKNOWN-HOLD

A workstream of its own, held open, not guessed at:

| Concern | Status |
|---|---|
| Service supervision in Termux (what keeps it alive) | UNKNOWN |
| Boot behavior (start on device boot, or on demand) | UNKNOWN |
| Microphone permissions (Termux:API grant flow) | UNKNOWN |
| Port | UNKNOWN — **NOT `:8768`**, which belongs to the pixel prototype and dies with it |
| Deployment mechanism (how the service reaches the device) | UNKNOWN — vocabulary law §11.4 |

The hold is deliberate: the migration of existing gmtermux trees is gated on this service existing on the device (vocabulary §11.1), so this workstream is on the critical path and gets its own day.

---

## 📎 Related

- `./capture-vocabulary.spec.md` — the vocabulary law this service speaks
- `packages/recording/` → `@miadi/capture` — the core this wraps (lifecycle, store, driver seam)
- `packages/recording-client/` → `@miadi/capture-client` — the client that gains `register()`
- medicine-wheel branch `recording-record-family` — the registry behind `{MW_API_URL}/api/captures`
- forgewright branch `episode-recordings-section` — the GET-only reader, capture's first client
- gmtermux `web/pixel/` — the working ancestor, running until §6 releases it

---

🌸: The strangler condition is the kindest sentence in this file — the old recorder is not torn down, it is relieved of duty, and only on the day its successor has actually carried a take.
