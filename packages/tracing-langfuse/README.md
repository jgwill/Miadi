# `@miadi/tracing-langfuse`

Langfuse as a Miadi tracing provider. One Langfuse project per domain, read through
`<DOMAIN>_LANGFUSE_PUBLIC_KEY`, `<DOMAIN>_LANGFUSE_SECRET_KEY` and `<DOMAIN>_LANGFUSE_BASE_URL`
(`CEREMONY_`, `CREATIVE_`, `ENG_`), answering the `@miadi/tracing` provider contract with metadata
only.

In the Miadi stack, the app and the chronicle room import `@miadi/tracing` and hand it this
provider once, at startup. Nothing else imports the Langfuse SDK. The reference an episode keeps,
`miadi-tracing:<domain>/<resource>/<id>`, never names Langfuse; this package is what resolves it.

## Install

```bash
npm i @miadi/tracing @miadi/tracing-langfuse
```

## Usage

```ts
import { createTracingService } from "@miadi/tracing"
import { LangfuseProvider } from "@miadi/tracing-langfuse"

const provider = new LangfuseProvider()            // process.env by default
provider.keyNames("ceremony")                      // ["CEREMONY_LANGFUSE_PUBLIC_KEY", "CEREMONY_LANGFUSE_SECRET_KEY", "CEREMONY_LANGFUSE_BASE_URL"]
provider.configured("ceremony")                    // true when the two keys are set
const tracing = createTracingService(provider)
```

`LANGFUSE_BASE_URL` defaults to `https://cloud.langfuse.com`. The provider's pages are
`<base>/project/<projectId>/traces/<id>`, `/prompts/<name>`, `/sessions/<id>` and
`/datasets/<id>`; the project id is read once per domain from the keys.

What this package answers: trace name, session, timestamp and the observations read (at most 100); a listing filtered on trace name or tags; prompt name, version, type and
labels; session id and creation time; dataset and score configuration names. What it never
answers: a prompt's body, a trace's input or output, a key.

## A trace of several observations, and its scores

`LangfuseWriter.writeTrace(domain, record)` writes one trace in one request: an observation named
after the trace, and one child per observation given, each with its metadata as one attribute per
key. It then writes each score, whose value is a number, a category or true/false. With a `traceId`
(32 hex characters) every id is made from it, so the same record sent again writes the same trace
and the same scores. No input and no output is sent.

`readTrace(domain, traceId)` reads back what the provider kept, as metadata: one entry per
observation id, and the scores through the v3 list (the v2 list on a server that has no v3). It
answers null for a few seconds after a write. It reads every page of the observation list, 100
rows at a time. Langfuse lists one row per write of an observation until it merges them: the row
with the later `updatedAt` is kept, and ids whose rows differ without two distinct timestamps are
named in `ambiguousObservationIds`. A page that fails after the first throws `LangfuseWriteError`,
so a partial trace is never returned.

## The coaia shim

`scripts/tracing-domain.sh <domain> fuse …` in jgwill/Miadi runs the `coaia` CLI against one
domain's project by exporting that domain's three values under the names coaiajs reads.

## License

MIT.
