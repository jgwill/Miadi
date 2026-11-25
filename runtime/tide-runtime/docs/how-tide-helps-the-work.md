# How tide helps the work
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#691 -->

On gaia, many agents work at once, each in its own tmux or herdr pane. tide is how a
person, or another program, knows what each of them is doing, answers the one that is waiting,
and gets all of them back after a reboot, without opening every terminal.

It is one runtime with four parts, in two languages.

| part | language | published as | lives in jgwill/Miadi |
|---|---|---|---|
| the runtime: daemon and `tide` CLI | Python | `ironsilk` on PyPI | `runtime/tide-runtime/` |
| the contract: one JSON Schema and its types | TypeScript | `@miadi/tide-contract` on npm | `packages/tide-contract/` |
| the client: read and steer panes from code | TypeScript | `@miadi/tide` on npm | `packages/tide/` |
| the cockpit: the same from a browser or a phone | Next.js page and API routes | part of Miadi, port 3335 | `app/tide/`, `app/api/tide/` |

```
 tmux / herdr panes ──► tide daemon (ironsilk) ──► ~/.miadi/navigator/
                         │  snapshot each interval     context/latest.json
                         │  unix socket, contract       context/snapshots.sqlite3
                         │  miadi.tide.daemon.v2
                         ▼
                  @miadi/tide-contract  (what every answer looks like)
                         ▼
                  @miadi/tide  (socket first, `tide` CLI as fallback, tmux/herdr for sends)
                         ▼
                  /api/tide/*  (token or tailnet identity)  ──►  /tide cockpit
```

## What each moment of the work uses

| moment | from a terminal | from code | from the cockpit |
|---|---|---|---|
| see every pane and its domain | `tide context`, `tide operator terminals` | `getContext()`, `getTerminals()` | the list, grouped by domain |
| read what an agent just said | `tide operator peek <pane>` | `peek(pane, lines)` | open a pane: its scrollback |
| answer an agent | `tide operator send <pane> --message "…" --run` | `sendKeys(pane, text)` | the reply box |
| review a long reply before answering | `tan <pane>` | `fetchReply`, `mark`, `deliver` | the annotator under the scrollback |
| find the agent that needs a person | `tide studio` (presence rail, `g`) | `getHerdrSnapshot()` | herdr panes by workspace |
| know which agent was in which pane | `tide agents list` | `getContext()`: each terminal's `agent` (`TidePaneAgent`) | (not yet shown) |
| come back after a reboot | `tide agents restore` (run by the tmux hook) | — | — |
| check the install | `tide doctor --release-target <version>` | `pingDaemon()`, `describeTransport()` | `/api/tide/health` |

## Steering is gated in both languages

A send types into a pane where an agent may run with every permission, so nothing types
without three checks, in Python (`tide operator send --run`) and in TypeScript (`sendKeys`):

1. the target is a live pane of the running tmux or herdr;
2. `${MIADI_HOME:-~/.miadi/navigator}/config.yml` says `mode: controller` and its lease has not expired;
3. stdin is a terminal, or a reviewed service set `TIDE_ALLOW_NON_INTERACTIVE_RUN=1`.

The cockpit's `/api/tide/steer` first checks the caller: a writer token, an admin's own token,
or a named person arriving over the tailnet. That route then passes
`humanConsentSteerGate(...)`: the person is the consent, so checks 2 and 3 count as satisfied,
and check 1 still applies.

## One contract, two languages

The daemon answers newline-delimited JSON on `~/.miadi/navigator/daemon.sock`:
`{contract_version: "miadi.tide.daemon.v2", request_id, action, payload}` in,
`{…, ok: true, data}` or `{…, ok: false, error: {code, message, retryable}}` out.
`@miadi/tide-contract` holds the schema (`schema/tide-api.schema.json`) and hand-written types
that a test compares with it. The test checks the types against the schema, not against the
runtime. The schema has to be changed with the runtime: ironsilk 0.9.35 added `agent`,
`window_index` and `pane_index` to each terminal (commit ffdcfa90), the 0.3.1 schema rejected
them, and `@miadi/tide-contract` 0.3.2 declares them (commit 83dec8c8).

## After a reboot

tmux saves every 15 minutes with the visible screens (jgwill/gaia#89, as the
`session-continuity` skill describes). Every Claude session
writes a binding line (session id, pane, command line, name, team) to
`/src/_sessiondata/data/terminal_bindings.jsonl`. The daemon records the agent in each pane with
every snapshot. When tmux restores, its hook runs `tide agents restore`, which relaunches the
agents that were running, with their launch alias and resume flag, 10 seconds apart, and types
the command without Enter for the ones that had exited. Try it without touching anything:
`tide agents restore --dry-run --force`. The full practice is the
`miadi-session-observability:session-continuity` skill in jgwill/miadi-orchestration-kit.

## Minimum versions

| for | needs | added in |
|---|---|---|
| `tide agents list`, `tide agents restore` | `ironsilk` 0.9.35 | commit ffdcfa90, tag v0.9.35 |
| hermes and pi resumed by their own flag | `ironsilk` 0.9.36 | commit c0f5a943 |
| `TerminalContext.agent` in TypeScript | `@miadi/tide-contract` 0.3.2 | commit 83dec8c8 |

Install with `sudo apt install miadi-tide` (jgwill/miadi-orchestration-kit, `packages/miadi/deb`),
which carries ironsilk, `@miadi/tide` and `@miadi/tide-contract`. Publishing and delivery are in
`RELEASE.md`.

## Where to read more

- Behaviour of the runtime: `../README.md`
- Specifications: `rispecs/tide-runtime/` in jgwill/Miadi, starting with `STATUS.md`,
  `15-agent-continuity.spec.md` and `16-steering-clients-and-cockpit.spec.md`
- The client and the contract: `packages/tide/README.md`, `packages/tide-contract/README.md`
- The cockpit: `app/tide/AGENTS.md`
- Why the model is `domain → project → workspace → session → pane`:
  `foundations/terminal-workspace-orchestration/synthesis.md`
