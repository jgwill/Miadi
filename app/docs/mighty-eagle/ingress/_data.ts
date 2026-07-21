import type { OutcomeEntry } from "../_components/outcome-explorer"

export interface GatewayRow {
  aspect: string
  hermes: string
  pkg: string
}

/** 02-gateway-webhook-ingress.spec.md:33-40 — load-bearing disambiguation */
export const TWO_GATEWAYS: GatewayRow[] = [
  {
    aspect: "What",
    hermes: "upstream hermes-agent's aiohttp listener inside the daemon",
    pkg: "Miadi service slice: POST /events",
  },
  {
    aspect: "Payload",
    hermes: '{"prompt": ...} per route template',
    pkg: "@miadi/hooks-core HookEventEnvelope",
  },
  { aspect: "Auth", hermes: "per-route HMAC-V2 timestamp signatures", pkg: "none yet (first slice)" },
  { aspect: "Idempotency", hermes: "built-in delivery cache", pkg: "MemoryLedger on idempotency_key" },
  { aspect: "Status", hermes: "deployed (loopback 14141)", pkg: "published, not deployed" },
]

/** 02-gateway-webhook-ingress.spec.md:49-62 — verbatim config shape */
export const ROUTE_CONFIG = `platforms:
  webhook:
    enabled: true
    extra:
      host: 127.0.0.1
      port: 14141
      rate_limit: 30
      routes:
        miadi-github:
          secret: <64-hex from ~/.hermes/miadi-github.webhook-secret>
          prompt: '{prompt}'
          deliver: log`

/** 02-gateway-webhook-ingress.spec.md:75-85 — path and recipe only, never a value */
export const HMAC_RECIPE = `X-Webhook-Timestamp:    <unix seconds>
X-Webhook-Signature-V2: hex( HMAC-SHA256( secret, "<timestamp>.<body>" ) )

# shell form, as the dispatcher does it
TS=$(date +%s)
SIG=$(printf '%s.%s' "$TS" "$BODY" \\
  | openssl dgst -sha256 -hmac "$SECRET" -hex \\
  | awk '{print $NF}')`

/** 02-gateway-webhook-ingress.spec.md:118-120 · handler outcome labels */
export const OUTCOMES: OutcomeEntry[] = [
  {
    id: "gateway_accepted",
    outcome: "gateway_accepted",
    tone: "ok",
    cause:
      "The signed POST reached the route and the gateway answered 202 or 200. The agent runs async from here — the handler is already done.",
    receipt: '{"delivery":"<id>","outcome":"gateway_accepted","http":202}',
  },
  {
    id: "dedup_skip",
    outcome: "dedup_skip",
    tone: "skipped",
    cause:
      "The delivery id was already in ~/.hermes/miadi-github.dedup. GitHub redelivers; one comment never triggers two runs. The gateway's own idempotency cache is the second net.",
    receipt: '{"delivery":"<id>","outcome":"dedup_skip"}',
  },
  {
    id: "gateway_failed",
    outcome: "gateway_failed",
    tone: "degraded",
    cause:
      "The route was reachable-but-unhappy or the curl timed out at 5 s. The dispatcher falls through to the detached read-only oneshot rather than giving up.",
    receipt: '{"delivery":"<id>","outcome":"gateway_failed","http":"<code|000>"}',
  },
  {
    id: "no_secret",
    outcome: "no_secret",
    tone: "degraded",
    cause:
      "The HMAC secret file was not readable, so no signed POST could be made at all. Same fall-through: the oneshot path on the read-only tier.",
    receipt: '{"delivery":"<id>","outcome":"no_secret"}',
  },
  {
    id: "oneshot_fallback_done",
    outcome: "oneshot_fallback_done",
    tone: "ok",
    cause:
      "The fallback ran: a detached ( hermes --toolsets miadi-readonly -z \"<prompt>\" ) & on the read-only tier. Detached means the webhook exec-timeout contract is never violated — the gateway-down drill measured 51 ms handler wall-time.",
    receipt: '{"delivery":"<id>","outcome":"oneshot_fallback_done","exit":<code>}',
  },
  {
    id: "dropped_no_binary",
    outcome: "dropped_no_binary",
    tone: "skipped",
    cause:
      "No hermes binary could be resolved by resolve_engine_bin.sh — not via MIA_CODE_HERMES_BIN, not on PATH, not at ~/.local/bin/hermes or the venv path. The event is receipted as dropped rather than silently lost.",
    receipt: '{"delivery":"<id>","outcome":"dropped_no_binary"}',
  },
]

export interface TriggerRow {
  surface: string
  file: string
  gate: string
}

/** 02-gateway-webhook-ingress.spec.md:124-127 */
export const TRIGGERS: TriggerRow[] = [
  {
    surface: "/agent <text> issue comment",
    file: ".github-hooks/issue_comment",
    gate: "author ∈ MIADI_AGENT_ALLOWED_AUTHORS (comma list, default jgwill); non-allowlisted authors are logged and ignored",
  },
  {
    surface: "actionnable label applied",
    file: ".github-hooks/issues (labeled branch)",
    gate: "label name exact match",
  },
]

export const INGRESS_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#456", "Gateway webhook ingress — the tracking issue"],
  ["jgwill/Miadi#493", "ep141 — commit 6a75f74f (webhook bridge)"],
  ["jgwill/Miadi#349", "The read-only tier the fallback runs on"],
]
