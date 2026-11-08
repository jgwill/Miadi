# miadi — hermes plugin (MightyEagle's Miadi bridge)

The Miadi platform bridge for the **MightyEagle** hermes-agent daemon on eury
(ep141, jgwill/Miadi#493). Source of truth lives here in the mightyeagle repo;
the deployed copy is a symlink:

```bash
ln -s /usr/local/src/mightyeagle/runtime/hermes-plugins/miadi ~/.hermes/plugins/miadi
hermes plugins enable miadi
systemctl --user restart hermes-gateway
```

## Capability tiering (amendment A2)

Two toolsets, assigned per channel of origin via `platform_toolsets` in
`~/.hermes/config.yaml`:

| Toolset | Tools | Bound to |
|---|---|---|
| `miadi-readonly` | `miadi_board_status`, `miadi_events_tail`, `miadi_api_read` | webhook (outsider-authored text), telegram, cli |
| `miadi` | `miadi_event_append`, `miadi_api`, `miadi_episode_register`, `miadi_ilex_task`, `miadi_herdr_route` | telegram + cli only |

Webhook-borne conversations never gain session-spawning (`miadi_herdr_route`)
or write access.

## What it touches

- **Conductor sessiondata** (first set of `MIADI_CONDUCTOR_SESSION_ROOT`,
  `CONDUCTOR_SESSION_ROOT`, `MIADI_SESSIONDATA_ROOT`; default `/src/_sessiondata`
  — the `@miadi/hermes-conductor` v0.2.0 order):
  reads `_conductor_snapshot.json`, tails/appends `_conductor_<channel>.jsonl`
  in the `@miadi/hermes-conductor` hooksSink line shape
  (`captured_by: mightyeagle_hermes`). Appended events validate against the
  closed TerminalEventContract kind union — zero changes needed in
  `@miadi/hermes-conductor` (amendment D4).
- **Miadi platform API** (`MIADI_API_URL`, default `http://localhost:3335`):
  full access via `miadi_api`; GET-only prefix-allowlisted via `miadi_api_read`.
  The allowlist matches whole segments of the percent-decoded route and refuses
  `.`/`..` segments, because the server resolves them (`/api/health/%2e%2e/lattices`
  reaches the lattices route).
  Hook discovery is `GET /api/hooks/list`; `/api/hooks` itself is not a route.
  API calls wait up to 30 s: a dev-mode target (gaia) compiles routes on first
  hit, and parallel tool calls were measured stalling past 8 s on it.
  Requests carry `Authorization: Bearer` from `MIADI_API_TOKEN_READER` (read
  tier) or `MIADI_API_TOKEN_WRITER` (`miadi_api`), per `lib/api-tokens.ts`.
  The read tier never carries the writer token. Steer routes refuse loopback
  callers without the writer token.
- **Medicine-wheel** (first set of `MIADI_CHRONICLE_MW_URL`, `MW_API_URL_OVERRIDE`,
  `MW_API_URL`; default `http://127.0.0.1:8040` — the `@miadi/inquiry-weave` order):
  `miadi_episode_register` → `POST /api/inquiry-weaves`
  (`packages/inquiry-weave` storage contract). `mw.tail3b11eb.ts.net` is the
  offline docker wheel; a value naming it is stale.
- **herdr**: `miadi_herdr_route` creates a labeled tab and starts a `claude`
  session with a prompt — the landing strip for routed compositions (ep139
  relational-routing weave). Launch-contract aware: `episode` and
  `session_id` export as `MIADI_EPISODE` / `CONDUCTOR_SESSION_ID` env,
  `cwd` and `mcp_config` shape the session, `idempotency_key` dedups
  (state: `$HERMES_HOME/miadi-herdr-route.dedup`), and receipted routing
  lands in the conductor session when `session_id` is given. The root pane
  is renamed to the tab label so tide can re-resolve it by label
  (`pane_labeled` in the receipt).

Orchestration discipline (field-learned): when injecting a prompt into a
RUNNING claude composer (send-text + Enter), the composer may swallow the
first Enter — always verify submission by reading the pane, and re-send
Enter if the text still sits in the input. (`herdr pane run` of a shell
command is not affected.)

## Slash command

`/miadi-status` — platform reachability, API token presence (never values),
conductor root, and medicine-wheel reachability (`GET /api/nodes?limit=1`, 3 s)
at a glance.

## Compatibility

Manifest v1 (`plugin.yaml` without `manifest_version`), which hermes-agent
supports indefinitely. 0.1.0 ran on `06c72970` (v0.18.2, the ep141 pin). 0.2.0 was
verified on `633dda6d` (main, 2026-09-19). The `ctx.register_tool` and
`ctx.register_command` calls are unchanged between the two. On both,
`known_plugin_toolsets` keeps a known-but-unlisted plugin toolset off, so
webhook stays on `miadi-readonly`.
