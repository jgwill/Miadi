import type { PackageEntry } from "../_components/package-table"

/** 06-package-substrate-map.spec.md:28-41 — versions read from manifests 2026-07-18 */
export const PACKAGES: PackageEntry[] = [
  {
    name: "@miadi/hermes-conductor",
    version: "0.1.1",
    group: "event",
    seam: "The event substrate",
    role: "TerminalEventContract (closed unions), ConductorState v1 snapshots, hooksSink JSONL layout — the plugin's board and events tools and every delegation receipt speak this contract.",
    note: "Zero changes were needed for ep141 (amendment D4).",
  },
  {
    name: "@miadi/hooks-core",
    version: "0.5.0",
    group: "event",
    seam: "Canonical event language",
    role: "Cross-agent taxonomy, HookEventEnvelope + deriveIdempotencyKey, and the typed Episode-099 plan-review contract: PLAN_REVIEW_EVENT_TYPES, correct-by-construction approval≠execution-authorization builders, SupervisedLaunch, discoverPlanPerspectives.",
    note: "Capability #7 of the umbrella SPEC is realized here, not pending.",
  },
  {
    name: "@miadi/hooks-gateway",
    version: "0.1.0",
    group: "ingress",
    seam: "Future durability layer",
    role: "POST /events with an idempotency ledger, for canonical events. This is NOT the deployed webhook ingress — see the disambiguation on the ingress page.",
  },
  {
    name: "@miadi/a2a-contracts",
    version: "0.1.1",
    group: "ingress",
    seam: "A2A v2 — the active typed direction",
    role: "16 HAWK interfaces, Envelope with traceId/sessionId/idempotencyKey. The a2a/ folder's warnings apply to v1 (the Redis-broker history) only.",
  },
  {
    name: "@miadi/episodic-memory-schema",
    version: "0.2.0",
    group: "registration",
    seam: "Continuity lineage",
    role: "episode.parentEpisodeId and lineage plus provenance/consent blocks realize the chronicle-versus-aspiration guardrail; v0.2.0 observation adapters read historical episode.yaml vessels without flattening them.",
    note: "Launch-contract continuity.parent_trace_id should resolve against this schema.",
  },
  {
    name: "@miadi/tide + @miadi/tide-contract",
    version: "0.2.1 / 0.2.1",
    group: "navigator",
    seam: "Navigator seam",
    role: "Typed herdr client (src/herdr.ts, live-verified against herdr 0.7.4) — the convergence target for miadi_herdr_route; continuity read-model with getResumeLink, getAudioManifestLink, listPendingApprovals.",
    note: "Open seam: the miadi.tide.daemon.v2 socket exposes only get_context/ping/detect. Named-session enumeration (list_sessions) is SQLite-only, so daemon-side session visibility needs a new socket action before hermes can see navigator sessions through the contract.",
  },
  {
    name: "@miadi/inquiry-weave",
    version: "0.3.0",
    group: "registration",
    seam: "Weave-card registration",
    role: "registerEpisode/registerArtefact → POST /api/inquiry-weaves (the record miadi_episode_register sends), registerEpisodeNode → POST /api/nodes; scaffoldEpisode consumed by passages.",
    note: "Carries the stale LAN-IP default that the MW-URL policy retires.",
  },
  {
    name: "passages",
    version: "js 0.1.4",
    group: "registration",
    seam: "Vessel birth",
    role: "mkepisode creates the episode dir and episode.yaml and, with MW_API_URL or --register, registers the card at birth via registerEpisodeNode, receipting .mw-registration.json.",
    note: 'Its own rispec baseline ("0.1.2 placeholder, no tests") is stale — it is implemented and tested.',
  },
  {
    name: "@miadi/plan-insight",
    version: "0.3.1",
    group: "navigator",
    seam: "Plan-review carriage",
    role: "perspective → chart → trace → memory (miadi.miette.perspective.ready); registers PerspectiveRecord → POST /api/plan-perspectives.",
    note: "Its register.ts throws without MW_API_URL — the reference pattern the MW-URL policy adopts. Review delivery today flows Telegram-audio via the navigator, not the hermes gateway.",
  },
  {
    name: "@miadi/agent-pi",
    version: "^2.0.0",
    group: "provider",
    seam: "The concrete Pi provider shim",
    role: "External jgwill/agent-pi — the shim behind the specs' ava-pi-coding-agent label; skillsets (episode-intake, relational-routing, tmux-witness, ceremony-actions) map onto the routing weave and the Yaupon witness path.",
  },
  {
    name: "@miadi/stcbots",
    version: "1.0.0",
    group: "ingress",
    seam: "GitHub-native STC write-back",
    role: "@stcgoal, @stcissue, @stcmastery, @stckin — the existing counterpart to the webhook read-in path.",
  },
  {
    name: "miadi (js)",
    version: "2.0.3",
    group: "manifest",
    seam: "The composition manifest",
    role: 'Its dependency list is the declared "what miadi-agent is composed of" — keep it in step with actual versions.',
  },
]

export interface EndpointRow {
  endpoint: string
  record: string
  registeredBy: string
}

/** 06-package-substrate-map.spec.md:60-64 */
export const MW_ENDPOINTS: EndpointRow[] = [
  {
    endpoint: "POST /api/inquiry-weaves",
    record: "MedicineWheelWeaveRecord (weave card)",
    registeredBy: "inquiry-weave registerEpisode/registerArtefact, plugin miadi_episode_register",
  },
  {
    endpoint: "POST /api/nodes",
    record: "EpisodeNodeRecord (episode card, born-registered)",
    registeredBy: "mkepisode --register via registerEpisodeNode",
  },
  {
    endpoint: "POST /api/plan-perspectives",
    record: "PerspectiveRecord",
    registeredBy: "plan-insight-register",
  },
]

export interface TelegramRow {
  surface: string
  owner: string
  purpose: string
}

/** 06-package-substrate-map.spec.md:79-83 */
export const TELEGRAM_SURFACES: TelegramRow[] = [
  {
    surface: "MightyEagle bot (token pending)",
    owner: "hermes daemon",
    purpose: "conversational herd voice, full tool tier",
  },
  {
    surface: "audio-review thread (last_telegram_message_id in tide-contract)",
    owner: "navigator / plan-insight",
    purpose: "plan-review audio delivery",
  },
  {
    surface: "/resume <name> commands",
    owner: "tide-runtime session store",
    purpose: "navigator session resumption",
  },
]

export const SUBSTRATE_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#499", "Package substrate map — the tracking issue"],
  ["jgwill/Miadi#467", "Package dependency truth rules"],
  ["jgwill/Miadi#493", "ep141 — the episode the versions were read during"],
]
