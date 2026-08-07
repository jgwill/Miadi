# @miadi/voice-client

HTTP access to the Miadi voice layer: the `/api/voice/*` envelope, the two-name
token tier, and a dependency-free fetch client that speaks both.

```
@miadi/voice          ── the capability: Edge-TTS producer, persona map,
     ▲                    KV ledger, audio store. Holds the credentials.
app/api/voice         ── routes: validate, call the capability, answer the envelope
     ▲
@miadi/voice-client   ── this package
     ▲
@miadi/voice-mcp · app/voice · scripts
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
    host: "gaia",
    cwd: process.cwd(),
    multiplexer: "tmux",              // or "herdr"; "none" is refused
    session: "stcbot",                // herdr also needs workspace + pane
    pane: process.env.TMUX_PANE,
  },
});
console.log(voice.audioUrl(message));         // → /api/voice/audio/<id>.mp3
```

**`origin` is not optional.** Since 2026-08-04 the server refuses a publish that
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

**The name states the tier.** This is the portal's own law (`lib/api-tokens.ts`),
adopted here rather than re-invented: the portal once had eight names for two
ideas, and an MCP server holding a reader-tier value under a writer-sounding name
had every write answer 401 with nothing in the name to explain why. So
`resolveVoiceToken()` always returns the tier alongside the value, and a 401 on a
write-gated route says which tier was presented and which variable to set:

```
POST /api/voice/publish → 401: Unauthorized. This route requires a WRITER token
and a reader-tier token was presented. Set MIADI_API_TOKEN_WRITER — a reader
token never satisfies a write.
```

An unset variable is not an open door: no token resolves to tier `none`.

## The episode binding

`publish({ episode })` writes the binding **with** the record. The route stores
it at `metadata.episode` and refuses anything that is not a chronicle folder
name — a mis-shaped binding in the ledger is worse than none, because every
reader afterwards believes it.

Verified 2026-08-04: of 100 records in the live ledger, 7 could name their
episode, and only incidentally, because an agent happened to be standing in the
folder. `episodeOf()` reads both forms and reports which one it found:

```ts
episodeOf(message)   // → { episode: "2026-…-episode-308-…", binding: "declared" }
                     // → { episode: "2026-…-episode-300-…", binding: "path" }
                     // → { episode: null, binding: "none" }   ← valid answer
```

`binding: "none"` is not a failure. **What is deliberately absent** is a ranked
resolver — deciding which episode an agent is "in" when nothing says so. That
order is owed by the voice-episode-binding spec
(`packages/voice-mcp/SPEC-LINKS.md` § *What the missing document blocks*), and a
resolver written here would become a competing definition of it.

## Consuming it

**From Node** (the MCP server, scripts) — the package entry, built ESM:

```ts
import { createVoiceClient } from "@miadi/voice-client";
```

**From the Next app** — the source module directly:

```ts
import { EPISODE_METADATA_KEY, type VoicePublishRequest }
  from "@/packages/voice-client/src/envelope";
```

The two differ because this package publishes a built `dist` (so Node can import
it at runtime) and therefore writes explicit `.js` specifiers in its own imports,
while the app's webpack pass does not alias `.js` to `.ts`
(`experimental.extensionAlias` is unset in `next.config.ts`). `envelope.ts` is
deliberately free of relative imports so it can be read from either side.

## Development

pnpm workspace. Never run `npm install` here.

```bash
pnpm --filter @miadi/voice-client build       # tsc → dist/
pnpm --filter @miadi/voice-client test        # 10 contract tests, no network
```

Tests inject `fetch`; nothing here reaches the network. They cover the two things
a voice caller gets wrong: the credential tier, and whether a record can say
which episode it belongs to.

🌸: Two rooms that could always hear each other finally share a doorway — and the
door knows which key opens it.
