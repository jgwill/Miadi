# `@miadi/tracing`

The tracing service layer of the Miadi Factory: what the app, the chronicle room and the kit import
when they need a trace, a prompt, a session, a dataset or a score configuration, without knowing
which provider is behind it.

In the Miadi stack, an episode records the tracing resources it drew on under `tracing:` in
`episode.yaml`, by **domain** and **resource** (`@miadi/episodic-memory-schema` types that list).
This package is the other half: the contract a provider implements, and the service a host calls.
`@miadi/tracing-langfuse` is the first provider.

## The three domains

| domain | what traces there | keys the provider reads |
|---|---|---|
| `ceremony` | the research, the screenwalks, the reviews, the agents, the chronicle | `CEREMONY_<PROVIDER>_*` |
| `creative` | what we create: the stories, the fiction and the other creative projects | `CREATIVE_<PROVIDER>_*` |
| `eng` | the engineering of the Factory itself | `ENG_<PROVIDER>_*` |

Each domain is one project at the provider with its own keys. The reference
`miadi-tracing:<domain>/<resource>/<id>[@<version>]` names the domain and the resource, never the
provider, so a later provider changes no episode.

## Install

```bash
npm i @miadi/tracing @miadi/tracing-langfuse
```

## Usage

```ts
import { createTracingService } from "@miadi/tracing"
import { LangfuseProvider } from "@miadi/tracing-langfuse"

const tracing = createTracingService(new LangfuseProvider())   // reads <DOMAIN>_LANGFUSE_* from process.env

tracing.domains()                                                // the domains that have keys
await tracing.describe("miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120")
// → { ref, reference, name, session, timestamp, observations }
await tracing.describe({ domain: "ceremony", resource: "prompt", id: "miadi-ep120-fork-voice-layer-ingestion-261009", version: 2 })
// → { ref, reference, name, version, labels }
await tracing.prompt("ceremony", "miadi-ep120-fork-voice-layer-ingestion-261009", { label: "production" })
// → { name, version, labels }: the version a label names now, since a label moves and a version does not
await tracing.uiUrl("miadi-tracing:ceremony/trace/94e83f…")      // the provider's page, for a viewer who may edit
```

What crosses this layer is metadata: names, versions, labels, sessions, timestamps, counts, the
provider's page. Never a key, never a prompt body, never a trace's input or output. A provider
that is unreachable answers `null` or an empty list; the service never throws.

## The skills a trace used

A skill is named by a trace as `{ name, version, digest?, home? }` (`SkillReference`). `home` is
`commons` for a shared skill and `workshop` for one its author keeps in their own folder. The trace
carries one tag for each, `skill:<name>@<version>` (`skillTraceTag`), so the traces that used a version
can be listed. `describe` answers them as `skills` when a trace has any.

## A decision instance

`miadi-tracing:eng/decision/<instance id>` names one decision a decision model made. The instance is
kept in a ledger on a host, not at the provider. What the provider holds is its trace, once someone
sent it, tagged `decision:<instance id>` (`decisionTraceTag`). `describe` and `uiUrl` find that trace
by its tag: a decision opens at its trace's page, and both answer null when no trace was sent.

## Writing a provider

Implement `TracingProvider`: `name`, `keyNames(domain)`, `configured(domain)`, `project(domain)`,
`getTrace`, `listTraces`, `getPrompt`, `listPrompts`, `getSession`, `listDatasets`,
`listScoreConfigs`, `uiUrl(domain, ref, project)`. Read the domain's settings with
`readDomainEnv(domain, suffixes)`. Answer metadata only.

## License

MIT.
