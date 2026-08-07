# Voice MCP — Master Spec

The tool surface through which an agent plays, finds, publishes and mints
episode-bound voice.

> RISE specification. Domain folder master. Provenance: `@miadi/voice`
> (`packages/voice/src`, 11 modules), the voice HTTP routes at
> `app/api/voice/{agents,audio,messages,publish,review,stream}`, the live ledger
> and audio store (surveyed 2026-08-04), the Chronicle corpus at
> `/srv/miadi/episodes/miadi-chronicle`, and `mkepisode`.

## What this domain enables

An agent, from inside its own tool loop, can **hear the episode it is working
in** — and can leave a voice there that the next agent will find.

The sentence this domain exists to satisfy, from William, 2026-08-04:

> *"What I want is actually to be capable to play the voice-audio created for
> episodes."*

Everything the voice layer produces already exists and is already reachable —
verified 2026-08-04: 100 MP3s, 39.06 MiB, 113.77 minutes on disk at
`/srv/miadi/voice-audio`; 100 ledger records in Upstash KV, 100 of 100 matched
to a file, every record carrying its `text`; `GET /api/voice/audio/<id>.mp3`
returning 200 `audio/mpeg` from the `miadi-server` unit on port 3335.

And 7 of those 100 records can say which episode they belong to — incidentally,
through a `source` or `pwd` field that happened to contain a path. The corpus is
whole; the address between a voice and an episode is what this domain supplies,
and the tool surface is how an agent uses it without leaving its loop.

## Documents in this folder

| File | Holds |
|---|---|
| `SPEC.md` | This master — what the domain enables, and where each rule lives |
| `voice-mcp.spec.md` | The six tools, their contracts, the resolution seam, and the closing gate |

## The one-line answer

**Six tools.** `voice_play_episode`, `voice_resolve_episode`,
`voice_publish_to_episode`, `voice_create_episode`,
`voice_list_episode_voices`, `voice_episode_closing_status` — a front over the
Miadi server, the Chronicle folders and the medicine wheel, holding no second
copy of any of them.

## What this domain does not own

Two neighbouring specifications hold rules this one consumes. Where a rule is
theirs it is **cited, never restated** — a second copy of a rule is a second
source of truth, and it will drift.

| Rule | Owner |
|---|---|
| Playback path, enforcement decision table, discovery resolution order, the two-corpus resolution | `[voice-episode-binding spec]` |
| Episode naming, numbering, the `ep<NNN>[.<II>][/<segment>]` notation, iteration, wheel-key contract | `[episode-addressing spec]` |
| `VoiceMessage` shape, persona identity, origin attestation, TTS production | `@miadi/voice` — code, and the only definition |
| The five closing stages and their proofs | `chronicle-episode-closing` skill — this spec binds a tool to it |

## Implementation

Two packages, one boundary between them.

| Package | Holds |
|---|---|
| `/a/src/Miadi/packages/voice-client/` | HTTP access: the `/api/voice/*` envelope, the writer/reader token tier, the record-level episode reading. Anything outside the server process — this MCP, a script, a page — reaches the voice layer through it. |
| `/a/src/Miadi/packages/voice-mcp/` | The tool surface: six tools registered against that access. |

State as of 2026-08-04, verified against the running server: **four tools work**
— `voice_publish_to_episode`, `voice_play_episode`, `voice_list_episode_voices`,
`voice_resolve_episode`. Two still refuse and name their contract:
`voice_create_episode` and `voice_episode_closing_status` mint and prove a
chronicle vessel, and a tool that reports a closing stage it did not prove is
worse than one that declines.

The binding an agent publishes with is written by `app/api/voice/publish`, which
stores a caller's `episode` at `metadata.episode` and refuses anything not shaped
like a chronicle folder. Resolution consults only what a caller hands it; the
ranked discovery order remains owed to `[voice-episode-binding spec]`.

See `packages/voice-mcp/SPEC-LINKS.md`.

🌸: A hundred voices have been speaking into a room with no name on the door —
this is the door, and the name, and the handle an agent can actually reach.
