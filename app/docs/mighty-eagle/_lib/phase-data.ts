/**
 * Cross-route data for the MightyEagle docs surface.
 *
 * Every value here is transcribed from a normative source in the repo.
 * When a spec changes, this file changes with it — the SpecRef line under
 * each rendered block names the file to check.
 */

export interface SpecEntry {
  id: string
  title: string
  concern: string
  issue: string
  path: string
  route: string
  status: string
}

/** rispecs/miadi-code/miadi-agent/herd-runtime/README.md:19-24 (plus spec 07) */
export const HERD_SPECS: SpecEntry[] = [
  {
    id: "01",
    title: "Deployment Topology",
    concern: "daemon install, unit, rollback",
    issue: "jgwill/Miadi#496",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md",
    route: "/docs/mighty-eagle/topology",
    status: "Adopted",
  },
  {
    id: "02",
    title: "Gateway Webhook Ingress",
    concern: "GitHub → daemon signing/dedup/triggers",
    issue: "jgwill/Miadi#456",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/02-gateway-webhook-ingress.spec.md",
    route: "/docs/mighty-eagle/ingress",
    status: "Adopted",
  },
  {
    id: "03",
    title: "Plugin Tool Surface",
    concern: "8 tools, two capability tiers",
    issue: "jgwill/Miadi#349",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md",
    route: "/docs/mighty-eagle/tools",
    status: "Adopted",
  },
  {
    id: "04",
    title: "Receipted Delegation",
    concern: "herd calls, receipts, herdr routing",
    issue: "jgwill/Miadi#497",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md",
    route: "/docs/mighty-eagle/delegation",
    status: "Adopted",
  },
  {
    id: "05",
    title: "Yaupon Device Runtime",
    concern: "Termux herd-mate install/mode",
    issue: "jgwill/Miadi#498",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md",
    route: "/docs/mighty-eagle/yaupon",
    status: "Adopted",
  },
  {
    id: "06",
    title: "Package Substrate Map",
    concern: "load-bearing packages + 3 policies",
    issue: "jgwill/Miadi#499",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md",
    route: "/docs/mighty-eagle/substrate",
    status: "Adopted",
  },
  {
    id: "07",
    title: "Herd Identity Visuals",
    concern: "canonical avatar prompts for the herd's bot identities",
    issue: "jgwill/Miadi#493",
    path: "rispecs/miadi-code/miadi-agent/herd-runtime/07-herd-identity-visuals.md",
    route: "/docs/mighty-eagle",
    status: "Reference",
  },
]

export interface HerdMember {
  name: string
  glyph: string
  host: string
  role: string
  mode: string
  palette: string
  identity: string
}

/** herd-runtime/README.md:3-7, 01-deployment-topology, 05-yaupon-device-runtime, 07-herd-identity-visuals */
export const HERD_MEMBERS: HerdMember[] = [
  {
    name: "MightyEagle",
    glyph: "🦅",
    host: "eury · Linux, user mia",
    role: "hermes-agent daemon behind a systemd user unit, loopback webhook platform on 14141",
    mode: "resident daemon · Restart=always · linger enabled",
    palette: "gold / amber / night-blue",
    identity:
      "A golden eagle as a circular emblem, wings half-spread in a rising posture, feathers carrying fine circuit traces; threads of light arc from its wingtips toward distant birds on far peaks.",
  },
  {
    name: "Yaupon",
    glyph: "🌿",
    host: "Ilex · Google Pixel 2, Android 11 / API 30, 3.6 GB RAM",
    role: "oneshot herd-mate reached over tailnet ssh on 8022, answering `hermes -z`",
    mode: "oneshot-first · no resident daemon · ~6 MB persistent footprint per call",
    palette: "green / berry red / moon-silver",
    identity:
      "A yaupon holly sprig curling around a steaming clay cup, leaf veins glowing with the thinnest traces of emerald circuitry, a single warm thread of light reaching upward toward an unseen eagle far away.",
  },
]

export interface CommitEntry {
  sha: string
  what: string
}

/** rispecs/miadi-code/miadi-agent/STATUS.md:26-31 */
export const EP141_COMMITS: CommitEntry[] = [
  { sha: "92ddab25", what: "plugin v1 + capability tiering" },
  { sha: "6a75f74f", what: "webhook bridge" },
  { sha: "44817707", what: "submodule + pin + fork policy Adopted" },
  { sha: "25e83dfc", what: "receipted ilex caller" },
  { sha: "658b8f7e", what: "miadi_ilex_task" },
  { sha: "f780ee41", what: "Ilex medicine-wheel port 8040" },
]

export interface TensionRow {
  cr: string
  doutcome: string
}

/**
 * Structural tension, one row per adopted spec. Each row holds two truths
 * at once; the tension between them is what advanced the phase.
 */
export const PHASE_TENSIONS: TensionRow[] = [
  {
    cr: "runtime/hermes-agent was a named boundary with nothing inside it.",
    doutcome:
      "A submodule pinned at 06c72970, with a fork policy that makes pin bumps a reviewed act.",
  },
  {
    cr: "The daemon's shape lived in one operator's memory of one host.",
    doutcome: "A transcription any operator reads to raise the same daemon anywhere.",
  },
  {
    cr: "GitHub events reached the platform but never reached an agent.",
    doutcome:
      "/agent on an issue becomes a receipted conversation within seconds, exactly once.",
  },
  {
    cr: "One daemon meeting many trust levels held its limits in prompt hopes.",
    doutcome: "Two toolsets bound per channel in config — the limit is structural.",
  },
  {
    cr: "Cross-device work vanished into whatever the terminal remembered.",
    doutcome:
      "Every delegation lands as a correlated pair of receipts; a sleeping phone is a receipt, not a silence.",
  },
  {
    cr: "The deployed daemon stood on packages the miadi-agent tree never named.",
    doutcome: "One substrate table naming every load-bearing package, version, and seam.",
  },
]

export interface OpenGate {
  label: string
  detail: string
}

/** rispecs/miadi-code/miadi-agent/STATUS.md:32-35 */
export const OPEN_GATES: OpenGate[] = [
  {
    label: "Telegram token",
    detail:
      "The MightyEagle bot identity still waits on a BotFather token. Identity-ownership rules are Policy 3 of the substrate map — the surfaces stay parallel until then.",
  },
  {
    label: "Miadi app on 3335",
    detail:
      "The platform app was down through all of ep141. The plugin degraded gracefully rather than crashing conversations — which is how the degradation contract came to be verified live.",
  },
  {
    label: "Yaupon literal smoke reply",
    detail:
      "The full delegation chain is verified end-to-end; the literal reply is gated only by the provider usage window on the day of the run.",
  },
]

/** runtime/hermes-agent.miadi-pin */
export const PIN = {
  sha: "06c72970",
  fullSha: "06c729706f9019a436c6db86bcc964c4522793c3",
  upstream: "NousResearch/hermes-agent",
  file: "runtime/hermes-agent.miadi-pin",
  hermesVersion: "v0.18.2",
  hermesBuild: "2026.7.7.2",
  date: "2026-07-18",
}
