/**
 * Ground for /docs/voice.
 *
 * Transcribed from the three packages that carry the layer
 * (`packages/voice`, `voice-client`, `voice-mcp` — README, src/origin.ts,
 * src/closing.ts, src/handlers.ts) and the routes under `app/api/voice/`.
 * Tool states are read from the handlers, not from the README: on the stamped
 * date `voice-mcp/README.md` still announced four of six while `closing.ts`
 * had shipped the other two.
 */

export const TRANSCRIBED_ON = "2026-08-16"

export const STATUS: { label: string; value: string }[] = [
  { label: "Capability", value: "@miadi/voice 0.3.1 — Edge-TTS, persona map, KV ledger" },
  { label: "Client", value: "@miadi/voice-client 0.2.2 — envelope + token tier" },
  { label: "MCP", value: "@miadi/voice-mcp 0.4.0 — six tools" },
  { label: "Portal", value: "/voice · /voice/<id>" },
]

export interface Layer {
  layer: string
  is: string
}

export const LAYERS: Layer[] = [
  { layer: "@miadi/voice-mcp · app/voice · scripts", is: "Consumers — an agent's tool loop, the listening portal, one-off scripts." },
  { layer: "@miadi/voice-client", is: "What travels around a message: the request, the answer, the token tier, the episode binding." },
  { layer: "app/api/voice", is: "Routes: validate, call the capability, answer the envelope." },
  { layer: "@miadi/voice", is: "The capability: Edge-TTS producer, persona map, KV ledger, audio store. Holds the credentials." },
]

export interface OriginField {
  field: string
  read: string
}

export const ORIGIN_FIELDS: OriginField[] = [
  { field: "user", read: "whoami" },
  { field: "host", read: "hostname -s — not the FQDN" },
  { field: "cwd", read: "pwd, where the publisher actually stands" },
  { field: "multiplexer", read: '"tmux" or "herdr". "none" is refused.' },
  { field: "session", read: 'tmux display-message -p "#{session_name}" · herdr: default, or the name in the socket path' },
  { field: "pane", read: "$TMUX_PANE · herdr: $HERDR_PANE_ID (plus $HERDR_WORKSPACE_ID, $HERDR_TAB_ID)" },
]

export interface Tool {
  tool: string
  purpose: string
  state: "works" | "given"
}

export const TOOLS: Tool[] = [
  {
    tool: "voice_publish_to_episode",
    purpose: "Produce audio bound to its episode from the moment it exists.",
    state: "works",
  },
  {
    tool: "voice_play_episode",
    purpose: "Resolve an episode to its voice audio and return playable references.",
    state: "works",
  },
  { tool: "voice_list_episode_voices", purpose: "Enumerate and search an episode's voices.", state: "works" },
  {
    tool: "voice_resolve_episode",
    purpose: "Answer which episode an agent is inside — with the reason, the alternatives, and an honest null.",
    state: "given",
  },
  {
    tool: "voice_create_episode",
    purpose: "Mint a vessel via mkepisode, refuse the retired wheel, check number freedom over local ∪ origin/main, and report all five closing stages.",
    state: "works",
  },
  {
    tool: "voice_episode_closing_status",
    purpose: "Re-run the five proofs read-only and name drift in the reconciler's vocabulary.",
    state: "works",
  },
]

export const CLOSING_STAGES: { stage: string; whose: string }[] = [
  { stage: "created", whose: "the tool" },
  { stage: "committed", whose: "the human — the command is emitted, never run" },
  { stage: "pushed", whose: "the human — the command is emitted, never run" },
  { stage: "registered", whose: "the tool" },
  { stage: "receipt-verified", whose: "the tool" },
]

export const DRIFT_WORDS: string[] = [
  "GHOST-NODE",
  "UNCOMMITTED-VESSEL",
  "DIRTY-VESSEL",
  "UNPUSHED-VESSEL",
  "UNREGISTERED-VESSEL",
  "PENDING-RECEIPT",
  "LYING-RECEIPT",
  "POISONED-RECEIPT",
]

export const VOICE_ISSUE_REFS: [string, string][] = [
  ["jgwill/Miadi#590", "the return address and the binding"],
  ["jgwill/Miadi#604", "the read path"],
  ["jgwill/Miadi#501", "episode addressing"],
]
