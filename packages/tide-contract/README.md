# @miadi/tide-contract

The shared schema for steering agents in terminals: what the `tide` runtime answers and what a
client can expect back.

In the Miadi stack, `@miadi/tide` reads and steers the agents working in tmux or herdr panes,
and the `tide` runtime (the `ironsilk` Python package) does the work on the machine. This
package is the agreement between the two: one JSON Schema, and TypeScript types that follow
it. A Python runtime validates against the schema, a TypeScript client compiles against the
types, and a change to either shows up as a difference here first.

Works with:

- `@miadi/tide`: the TypeScript client, whose verbs return these types.
- the `tide` CLI and daemon from `ironsilk`: the runtime these shapes describe.

## Install

```bash
npm i @miadi/tide-contract
```

```ts
import type { ContextSnapshot, TidePeekResult, TideSendKeysResult } from "@miadi/tide-contract"
import { TIDE_DAEMON_CONTRACT_VERSION } from "@miadi/tide-contract"
import schema from "@miadi/tide-contract/schema/tide-api.schema.json" with { type: "json" }
```

## What it describes

| area | types |
|---|---|
| live context | `ContextSnapshot`, `TerminalContext`, `TidePaneAgent`, `TidePaneAgentState`, `TideAccount`, `WindowEvent`, `TideHealthResult` |
| terminals and detection | `TideTerminalsResult`, `TideTerminalTarget`, `TideDetectResult`, `TideDetectMatch` |
| reading and steering a pane | `TidePeekResult`, `TideSteerResult`, `TideSendResult`, `TideSendKeysResult` |
| herdr | `TideHerdrPaneInfo`, `TideHerdrInventory`, `TideHerdrWorkspaceInfo`, `TideHerdrTabInfo`, `TideHerdrWaitOutputResult`, `TideHerdrAgentStatusEvent` |
| agent lanes in an episode | `EpisodeLane`, `EpisodeLaneTopology`, `TideLaneCheckpoint`, `TideResumeLink`, `TideAudioManifestLink`, `TidePendingApproval`, `ObserverControllerPosture` |

A terminal carries its `window_index`, `pane_index` and `agent` from ironsilk 0.9.35 on: the
agent that runs, or ran, in the pane (`running`, `exited` or `lost`), or `null`. All three are
optional, so snapshots from older runtimes stay valid.

A terminal (`TerminalContext`, `TideTerminalTarget`) and the agent in it (`TidePaneAgent`) carry
the Unix account they run in, `account: { host, user }`: the host's short name (`hostname -s`)
and the user (`id -un`). `tideAccountAddress(account)` gives `<user>@<host>`, the same string as
the `id` of a draft event's `local-user` actor. A running agent's account is the reader's. An
exited or lost agent's comes from its binding line, and is absent while that line names no user.
The field is optional and never `null`: a runtime older than the field omits it.

Results that differ by multiplexer are unions discriminated by `multiplexer` (`"tmux"` or
`"herdr"`; absent means `"tmux"`). A peek is `{ target, resolved, content }` on tmux and
`{ multiplexer, pane, lines, text }` on herdr.

herdr pane ids look like `w1:p2`. Both segments are alphanumeric, because herdr allocates
letters past `p9` (`w2:pE`). The legacy form `1-2` is still accepted. Ids are scoped to a herdr
session: they are never reused while it runs and do not survive a restart. A stale id fails
with `pane_not_found`, and a pane `label` set with `herdr pane rename` is what a client matches
to find the current id.

## Runtime constants

Exported from the package and mirrored in the schema's `x-tide` metadata:

| constant | value |
|---|---|
| `TIDE_CLI_COMMAND` | `tide` |
| `TIDE_STATE_ROOT_ENV` | `MIADI_HOME` |
| `TIDE_DEFAULT_STATE_ROOT` | `~/.miadi/navigator` |
| `TIDE_DAEMON_CONTRACT_VERSION` | `miadi.tide.daemon.v2` |

The TypeScript types are written by hand and checked against the schema by a test that fails
when the two drift apart. Generating them from the schema is planned.

## Credential redaction

`schema/secret-redaction.json` is an ordered list of credential rules for pane captures.
`sanitizeSecrets(text)` applies it: a token keeps its first 6 characters followed by `***`
(`mwt_Qn***`, `sk-ant***`), a `NAME_TOKEN=value` or `Bearer value` keeps its label, and a
private key block is replaced whole. Running it twice changes nothing.

```ts
import { sanitizeSecrets } from "@miadi/tide-contract"

sanitizeSecrets("export MIADI_API_TOKEN=abc123def456ghi789")
// "export MIADI_API_TOKEN=abc123***"
```

The rules are plain regular expressions in the subset JavaScript and Python share, so a
runtime in another language can read the JSON (`@miadi/tide-contract/schema/secret-redaction.json`).
A test holds the exported `TIDE_SECRET_RULES` equal to it.
