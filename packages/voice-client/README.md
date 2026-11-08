# @miadi/voice-client

Publish and read Miadi voice messages over HTTP, with the right token.

In the Miadi stack, `@miadi/voice` makes the audio and holds the credentials, and a server
exposes it as `/api/voice/*` routes. This package is what everything else uses to reach those
routes: the request and response envelope, the two token tiers (reader and writer), the
episode binding, and a fetch client with no dependencies.

```
@miadi/voice          ── the capability: Edge-TTS producer, persona map,
     ▲                    KV ledger, audio store. Holds the credentials.
/api/voice/* routes   ── validate, call the capability, answer the envelope
     ▲
@miadi/voice-client   ── this package
     ▲
@miadi/voice-mcp · web pages · scripts
```

`@miadi/voice` stays the only definition of a `VoiceMessage`. This package
declares what travels **around** one: the request a publisher sends, the shape a
route answers, which routes demand a writer token, and where an episode binding
is written.

## Publishing a voice

```ts
import { createVoiceClient } from "@miadi/voice-client";

const voice = createVoiceClient();            // reads MIADI_API_TOKEN_WRITER
const message = await voice.publish({
  text: "The seat routed the chart and the roundtrip went green.",
  episode: "2026-08-03-episode-308-the-voice-that-carries-its-own-way-back",
  persona: "mia",
  lang: "en",
  source: "agent",
  // Required. Read in the SAME invocation that publishes — a pane id copied
  // from another message points a reply at somebody else's terminal.
  origin: {
    user: "mia",
    host: "my-host",
    cwd: process.cwd(),
    multiplexer: "tmux",              // or "herdr"; "none" is refused
    session: "work",                  // herdr also needs workspace + pane
    pane: process.env.TMUX_PANE,
  },
});
console.log(voice.audioUrl(message));         // → /api/voice/audio/<id>.mp3
```

**`origin` is not optional.** The server refuses a publish that
cannot be answered — absent, incomplete, or `multiplexer: "none"` — with
`400 { error, problems, help }`, and `VoiceApiError.message` carries every
problem plus the shape to send. The rule itself lives in `@miadi/voice`
(`checkOriginInput`); this package states that the field is owed and surfaces the
server's words rather than holding a second opinion about them.

## Configuration

| Variable | Meaning |
|---|---|
| `MIADI_API_TOKEN_WRITER` | Read and write. Required to publish. |
| `MIADI_API_TOKEN_READER` | Read only. Every write answers 401. |
| `NEXT_PUBLIC_MIADI_API_TOKEN_READER` | Browser-visible reader; a different value by design. |
| `MIADI_API_URL` | Where the routes are served. Default `http://127.0.0.1:3335`; in a browser, same origin. |

**The name states the tier.** `resolveVoiceToken()` always returns the tier alongside the
value, and a 401 on a write-gated route says which tier was presented and which variable to
set:

```
POST /api/voice/publish → 401: Unauthorized. This route requires a WRITER token
and a reader-tier token was presented. Set MIADI_API_TOKEN_WRITER — a reader
token never satisfies a write.
```

An unset variable is not an open door: no token resolves to tier `none`.

## Publishing a dialogue

`publishDialogue()` sends several personas in order to `POST /api/voice/dialogue`. Each turn
becomes a voice as `publish` makes one, and the answer's `joined` is one more voice holding the
whole dialogue as a single track. The origin and episode rules are the same as for `publish`.

```ts
const { dialogue, turns, joined } = await voice.publishDialogue({
  turns: [
    { persona: "ava", text: "Mia, what changed today?" },
    { persona: "mia", text: "A dialogue is now one track." },
  ],
  episode: "2026-11-03-episode-569-ava-and-mia-are-heard-the-two-voice-podcast-test-before-five-voices",
  origin: { user: "mia", host: "my-host", cwd: process.cwd(), multiplexer: "tmux", session: "work" },
});
console.log(voice.audioUrl(joined));
```

The answer is streamed (NDJSON: a line per turn, a keep-alive every 30 seconds, the result
last), because a long dialogue outlasts the five minutes Node's fetch waits for response
headers. `publishDialogue(request, onEvent)` hears each line; the call resolves with the result.

`foldersForEpisodeNumber()` reads `ep569`, `episode-569` and a bare `569`, and compares numbers,
so `ep44` finds a zero-padded `…-episode-044-…` folder.

## The episode binding

`publish({ episode })` writes the binding **with** the record. The route stores
it at `metadata.episode` and refuses anything that is not a chronicle folder
name — a mis-shaped binding in the ledger is worse than none, because every
reader afterwards believes it.

`episodeOf()` reads both forms and reports which one it found:

```ts
episodeOf(message)   // → { episode: "2026-…-episode-308-…", binding: "declared" }
                     // → { episode: "2026-…-episode-300-…", binding: "path" }
                     // → { episode: null, binding: "none" }   ← valid answer
```

`binding: "none"` is not a failure. There is deliberately no resolver that guesses which
episode an agent is "in" when nothing says so.

## Consuming it

**From Node** (the MCP server, scripts) — the package entry, built ESM:

```ts
import { createVoiceClient } from "@miadi/voice-client";
```
