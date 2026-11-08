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

## The coaia shim

`scripts/tracing-domain.sh <domain> fuse …` in jgwill/Miadi runs the `coaia` CLI against one
domain's project by exporting that domain's three values under the names coaiajs reads.

## License

MIT.
