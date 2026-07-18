# Herd Runtime 06 — Package Substrate Map

**Framework**: RISE v1.2
**Status**: Adopted (versions read from manifests 2026-07-18; seams from the ep141 deployment)
**Scope**: The workspace packages the herd stands on, their seams, and the policies that keep them coherent
**Tracking**: `jgwill/Miadi#499`
**Episode provenance**: `jgwill/Miadi#493` (ep141) · two package-study reports, session `1242cd0b`
**Parent**: `../SPEC.md` · consumed by every sibling in this family

---

## Desired Outcome

An agent wiring anything to the herd knows, from one page, which package
carries which weight, at which version, through which seam — and the three
policies (session root, MW URL, Telegram identity) that keep independent
packages advancing as one system.

## Current Reality

Before this spec, the miadi-agent tree referenced none of these packages by
name while the deployed daemon stood on several of them.

---

## The Load-Bearing Packages

| Package | Version | Herd seam |
|---|---|---|
| `@miadi/hermes-conductor` | 0.1.1 | **The event substrate.** `TerminalEventContract` (closed unions), `ConductorState` v1 snapshots, hooksSink JSONL layout — the plugin's board/events tools and every delegation receipt speak this contract (specs `03`, `04`). Zero changes were needed for ep141 (amendment D4). |
| `@miadi/hooks-core` | 0.5.0 | **Canonical event language.** Cross-agent taxonomy, `HookEventEnvelope` + `deriveIdempotencyKey`, and the typed Episode-099 plan-review contract (`PLAN_REVIEW_EVENT_TYPES`, correct-by-construction approval≠execution-authorization builders, `SupervisedLaunch`, `discoverPlanPerspectives`). Capability #7 of `../SPEC.md` is realized here, not pending. |
| `@miadi/hooks-gateway` | 0.1.0 | **Future durability layer** for canonical events (`POST /events`, idempotency ledger). NOT the deployed webhook ingress — disambiguation table in spec `02`. |
| `@miadi/a2a-contracts` | 0.1.1 | **A2A v2, the active typed direction** (16 HAWK interfaces, `Envelope` with traceId/sessionId/idempotencyKey). The `a2a/` folder's warnings apply to v1 (the Redis-broker history) only. Authority note below. |
| `@miadi/episodic-memory-schema` | 0.2.0 | **Continuity lineage.** `episode.parentEpisodeId`/lineage + provenance/consent blocks realize the chronicle-vs-aspiration guardrail; v0.2.0 observation adapters read historical `episode.yaml` vessels without flattening them. Launch-contract `continuity.parent_trace_id` should resolve against this schema. |
| `@miadi/tide` + `@miadi/tide-contract` | 0.2.1 / 0.2.1 | **Navigator seam.** Typed herdr client (`src/herdr.ts`, live-verified herdr 0.7.4) — the convergence target for `miadi_herdr_route` (spec `04`); continuity read-model (`getResumeLink`, `getAudioManifestLink`, `listPendingApprovals`). Known gap: the `miadi.tide.daemon.v2` socket exposes only `get_context`/`ping`/`detect` — named-session enumeration (`list_sessions`) is SQLite-only, so daemon-side session visibility needs a new socket action before hermes can see navigator sessions through the contract. |
| `@miadi/inquiry-weave` | 0.3.0 | **Weave-card registration** — `registerEpisode`/`registerArtefact` → `POST /api/inquiry-weaves` (the record `miadi_episode_register` sends), `registerEpisodeNode` → `POST /api/nodes`; `scaffoldEpisode` consumed by passages. Carries the stale LAN-IP default the MW-URL policy below retires. |
| `passages` | js 0.1.4 | **Vessel birth.** `mkepisode` creates the episode dir + `episode.yaml` and (with `MW_API_URL`/`--register`) registers the card at birth via `registerEpisodeNode`, receipting `.mw-registration.json`. Its own rispec baseline ("0.1.2 placeholder, no tests") is stale — it is implemented and tested. |
| `@miadi/plan-insight` | 0.3.1 | **Plan-review carriage** (perspective→chart→trace→memory; `miadi.miette.perspective.ready`); registers `PerspectiveRecord` → `POST /api/plan-perspectives`. Its `register.ts` **throws without `MW_API_URL`** — the reference pattern the MW-URL policy adopts. Review delivery today flows Telegram-audio (navigator), not the hermes gateway — binding below. |
| `@miadi/agent-pi` | ^2.0.0 (external `jgwill/agent-pi`) | **The concrete Pi provider shim** behind the specs' `ava-pi-coding-agent` label; skillsets (episode-intake, relational-routing, tmux-witness, ceremony-actions) map onto the ep139 routing weave and the Yaupon witness path. |
| `@miadi/stcbots` | 1.0.0 | **GitHub-native STC write-back** (@stcgoal/@stcissue/@stcmastery/@stckin). The existing counterpart to the webhook read-in path (spec `02`); the orchestration-proposal's hypothetical repos are unrealized alternatives to what this already ships. |
| `miadi` (js) | 2.0.3 | **The composition manifest** — its dependency list is the declared "what miadi-agent is composed of"; keep it in step with actual versions. |

**Two typed vocabularies, one authority rule**: hermes-conductor's
`TaskContract`/`TerminalEventContract` is the **deployed** coordination
vocabulary; a2a-contracts' HAWK `Envelope` is the **forward** inter-agent
vocabulary. Until a bridge spec exists, herd receipts use the conductor
contract; do not mix the two in one stream.

## Policy 1 — Session Root

The realized root is `/src/_sessiondata/<session_id>/`
(`CONDUCTOR_SESSION_ROOT` / `MIADI_SESSIONDATA_ROOT`). Contracts 01/02/04's
`.miadi/sessions/<id>/` remains the aspiration for the file-based launch
path. New herd work targets the sessiondata root.

## Policy 2 — Medicine-Wheel URL & Registration Map

Three MW endpoints, three record kinds — one table so no agent confuses them:

| Endpoint | Record | Registered by |
|---|---|---|
| `POST /api/inquiry-weaves` | `MedicineWheelWeaveRecord` (weave card) | `inquiry-weave registerEpisode/registerArtefact`, plugin `miadi_episode_register` |
| `POST /api/nodes` | `EpisodeNodeRecord` (episode card, born-registered) | `mkepisode --register` via `registerEpisodeNode` |
| `POST /api/plan-perspectives` | `PerspectiveRecord` | `plan-insight-register` |

**URL policy** (adopting plan-insight's pattern): `MW_API_URL` is
**required, env-first — no published default ships a LAN IP**. Deployed
reality: Ilex MW svc on `http://localhost:8040` (commit `f780ee41`).
Loopback fallbacks, where kept for ergonomics, track the deployed port.
Known drift to retire: `inquiry-weave` `DEFAULT_MW_URL =
http://192.168.2.30:3940` (src/env.ts, README, its rispec) and the plugin's
`127.0.0.1:3940` fallback — both pre-date the port move.

## Policy 3 — Telegram Identity Ownership

Three distinct Telegram surfaces exist; they are **separate identities and
must not share a bot token**:

| Surface | Owner | Purpose |
|---|---|---|
| MightyEagle bot (token pending) | hermes daemon | conversational herd voice, full tool tier |
| audio-review thread (`last_telegram_message_id` in tide-contract) | navigator / plan-insight | plan-review audio delivery |
| `/resume <name>` commands | tide-runtime session store | navigator session resumption |

Any future bridge (e.g., an audio-review thread continuing as a hermes
conversation) is its own spec; until then the surfaces stay parallel. The
orchestration `review` channel (contract 02) is **bound to the navigator's
Telegram-audio path** as deployed; a gateway-borne review path would be a
declared change, not a drift.

## Version Truth Discipline

`packages/AGENTS.md`'s index is regenerated from manifests (command included
in that file) whenever a package version changes — a stale index already
misled two published briefs (`ncp-story-studio` consume-table,
`mkepisode.spec.md` baseline). Cross-ref `jgwill/Miadi#467` (dependency
truth rules).

## What This Enables

The herd's weight-bearing walls are named. A new agent reads one table and
knows to write receipts in conductor language, register cards at the right
endpoint with a required URL, and never point two bots at one identity —
coherence by declaration rather than by tribal memory.

## Provenance

Package-study reports (coordination substrate; context/weave), RISE session
`1242cd0b-58f9-4fbb-95ab-93b53e1da827`, 2026-07-18; versions read from
manifests on branch `mightyeagle`.
