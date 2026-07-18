# Herd Runtime 03 — Miadi Plugin Tool Surface & Capability Tiering

**Framework**: RISE v1.2
**Status**: Adopted (tier boundary verified live: the webhook channel sees exactly the read-only trio)
**Scope**: The hermes plugin that gives the daemon its Miadi hands — tools, tiers, config, conductor interop
**Tracking**: `jgwill/Miadi#349` (first realized row of the provider-native extension surface matrix)
**Episode provenance**: `jgwill/Miadi#493` (ep141) — commits `92ddab25`, `658b8f7e`
**Parent**: `../SPEC.md` · ingress in `02` · delegation details in `04` · package seams in `06`

---

## Desired Outcome

The daemon converses on any channel with exactly the capability that channel
deserves: authenticated humans (Telegram, CLI) hold the full eight tools;
webhook-borne conversations carrying outsider-authored text hold three
read-only ones. An implementer recreates the plugin — schemas, handlers,
tiering — from this spec alone.

## Current Reality

`runtime/hermes-plugins/miadi/` (plugin.yaml, `__init__.py`,
`miadi_client.py`, README), symlink-deployed to `~/.hermes/plugins/miadi`,
enabled via `plugins.enabled: [miadi]` in config.yaml. Stdlib-only Python.

---

## Plugin Package Contract (upstream API at pin `06c72970`)

- `plugin.yaml`: `name`, `version`, `description`, `provides_tools` list.
- `__init__.py` exposes `register(ctx)`; the loader imports the directory as
  a package (relative imports work; `__file__` resolves through the deploy
  symlink — use `os.path.realpath` for repo-relative paths).
- `ctx.register_tool(name, toolset, schema, handler, check_fn=None,
  emoji="")` — handler signature `handler(args: dict, **kw) -> str`, always
  returning a JSON **string**; errors are returned as `{"error": ...}`,
  never raised.
- `ctx.register_command("miadi-status", handler, description)` → the
  `/miadi-status` slash command (platform/conductor/MW reachability).
- A tool name belongs to exactly **one** toolset — tiering is therefore two
  toolsets composed per channel, not per-tool flags.

## The Eight Tools

### Toolset `miadi-readonly` — safe for outsider-borne conversations
| Tool | Args | Behavior |
|---|---|---|
| `miadi_board_status` | `session_id` | read `_conductor_snapshot.json`; unknown id → list sessions that have boards |
| `miadi_events_tail` | `session_id`, `channel` (board\|agent\|file, default agent), `limit` (default 20, max 200) | tail TerminalEventContract JSONL; unknown channel → list available channels |
| `miadi_api_read` | `path` | GET only, prefix-allowlisted: `/api/health`, `/api/hooks`, `/api/stc`, `/api/session`, `/api/tide`, `/api/pde`, `/api/lattice`, `/api/lattices`, `/api/glyph-map` |

### Toolset `miadi` — authenticated channels only
| Tool | Args | Behavior |
|---|---|---|
| `miadi_event_append` | `session_id`, `kind`, `message`, optional `detail`, `agent_id`, `task_id`, `trace_id`, `run_id`, `correlation_id` | append one contract-valid event line (see interop below); invalid `kind` → rejected with the allowed list |
| `miadi_api` | `path`, `method` (GET\|POST\|PUT\|PATCH\|DELETE), `body` | full Miadi platform API access |
| `miadi_episode_register` | `record` (MedicineWheelWeaveRecord-shaped), optional `mw_url` | `POST {MW_API_URL}/api/inquiry-weaves` — the weave-card endpoint (endpoint map in spec `06`) |
| `miadi_ilex_task` | `prompt`, `session_id` (default ep141) | receipted delegation to the Ilex herd-mate (contract in spec `04`) |
| `miadi_herdr_route` | `prompt`, `tab_label`, `workspace` | open a labeled herdr tab and start a `claude` session with the prompt — the routing landing strip (spec `04`) |

## Capability Tiering — the two config keys that hold the boundary

```yaml
platform_toolsets:
  cli:      [file, terminal, miadi-readonly, miadi]
  telegram: [hermes-telegram, miadi-readonly, miadi]
  webhook:  [miadi-readonly]
known_plugin_toolsets:
  webhook:  [miadi-readonly, miadi]
  telegram: [miadi-readonly, miadi]
  cli:      [miadi-readonly, miadi]
```

**Both keys are required.** Upstream semantics: a plugin toolset the platform
has never "seen" **default-enables on every platform**. `platform_toolsets`
alone therefore does NOT restrict a new plugin toolset — `known_plugin_toolsets`
marks it known per platform, flipping absence-from-the-list to *disabled*.
This paragraph is security-load-bearing; it is also on the fork-policy
pin-bump checklist, because a pin change that alters these semantics silently
widens what webhook-borne text can reach.

Verified live: a webhook-channel conversation reports exactly
`miadi_api_read`, `miadi_board_status`, `miadi_events_tail` and cannot see
`miadi_herdr_route`.

## Environment / Config Surface

| Env | Default | Meaning |
|---|---|---|
| `CONDUCTOR_SESSION_ROOT` | `/src/_sessiondata` | the realized session root (contracts' `.miadi/sessions/` remains aspiration — reconciliation in `../SPEC.md`) |
| `MIADI_API_URL` | `http://localhost:3335` | Miadi platform app |
| `MW_API_URL` | env-first; see policy in spec `06` | medicine-wheel service (deployed Ilex port `8040` per commit `f780ee41`) |
| `MIADI_HERDR_WORKSPACE` | focused workspace | herdr routing target |

## Conductor Interop (zero package changes — ep141 amendment D4)

The plugin reads and writes `@miadi/hermes-conductor`'s on-disk contract
directly:

- Layout: `<root>/<session_id>/_conductor_snapshot.json` (ConductorState v1)
  and `<root>/<session_id>/_conductor_<channel>.jsonl`.
- Appended line shape mirrors the package's hooksSink:
  `{...event, captured_at: <timestamp>, captured_by: "mightyeagle_hermes"}`.
- TerminalEventContract required fields: `eventId`, `channel`, `kind`,
  `timestamp`, `message`, `traceId`, `runId`, `correlationId`.
- The **closed kind unions** (channel derives from kind):
  - board: `plan_updated`, `tasks_planned`, `board_metrics_changed`,
    `board_started`, `board_stopped`
  - agent: `builder_started_task`, `builder_completed_task`,
    `builder_failed_task`, `reviewer_requested_review`, `reviewer_approved`,
    `reviewer_rejected`, `scout_scaled_builders`, `conductor_replanned`,
    `human_input_required`, `human_input_received`, `human_input_resumed`
  - file: `file_locked`, `file_unlocked`, `lock_conflict_detected`,
    `lock_expired`
- Defaults when omitted: `eventId` = uuid4 hex, `timestamp` = local ISO,
  `runId` = `mightyeagle-<session_id>`, `correlationId` = `runId`,
  `traceId` = uuid4 hex.

## Graceful Degradation Contract

Unreachable services never crash a conversation: HTTP helpers return
`{"error": "unreachable: <url> ...", "hint": "service may be down; this is a
graceful degradation, not a crash"}` — verified live against the Miadi app
being down through all of ep141.

## What This Enables

The daemon reads the herd's board, writes contract-valid receipts, reaches
the platform API, registers episode cards, delegates to devices, and routes
work into the multiplexer — each hand extended exactly as far as the channel
of origin has earned. The tension between one daemon and many trust levels
resolves structurally, in config, not in prompt hopes.

## Provenance

ep141 commits `92ddab25` (plugin v1, 7 tools, tiering), `658b8f7e`
(`miadi_ilex_task`). Tier verification and degradation runs receipted in the
gateway logs, 2026-07-18.
