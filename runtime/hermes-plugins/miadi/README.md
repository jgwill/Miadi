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
| `miadi` | `miadi_event_append`, `miadi_api`, `miadi_episode_register`, `miadi_herdr_route` | telegram + cli only |

Webhook-borne conversations never gain session-spawning (`miadi_herdr_route`)
or write access.

## What it touches

- **Conductor sessiondata** (`CONDUCTOR_SESSION_ROOT`, default `/src/_sessiondata`):
  reads `_conductor_snapshot.json`, tails/appends `_conductor_<channel>.jsonl`
  in the `@miadi/hermes-conductor` hooksSink line shape
  (`captured_by: mightyeagle_hermes`). Appended events validate against the
  closed TerminalEventContract kind union — zero changes needed in
  `@miadi/hermes-conductor` (amendment D4).
- **Miadi platform API** (`MIADI_API_URL`, default `http://localhost:3335`):
  full access via `miadi_api`; GET-only prefix-allowlisted via `miadi_api_read`.
  Hook discovery is `GET /api/hooks/list`; `/api/hooks` itself is not a route.
- **Medicine-wheel** (`MW_API_URL`, default `http://127.0.0.1:8040`):
  `miadi_episode_register` → `POST /api/inquiry-weaves`
  (`packages/inquiry-weave` storage contract).
- **herdr**: `miadi_herdr_route` creates a labeled tab and starts a `claude`
  session with a prompt — the landing strip for routed compositions (ep139
  relational-routing weave). Launch-contract aware: `episode` and
  `session_id` export as `MIADI_EPISODE` / `CONDUCTOR_SESSION_ID` env,
  `cwd` and `mcp_config` shape the session, `idempotency_key` dedups
  (state: `$HERMES_HOME/miadi-herdr-route.dedup`), and receipted routing
  lands in the conductor session when `session_id` is given.

Orchestration discipline (field-learned): when injecting a prompt into a
RUNNING claude composer (send-text + Enter), the composer may swallow the
first Enter — always verify submission by reading the pane, and re-send
Enter if the text still sits in the input. (`herdr pane run` of a shell
command is not affected.)

## Slash command

`/miadi-status` — platform/conductor/medicine-wheel reachability at a glance.
