import type { TrailEntry } from "../_components/issue-trail"

export const TRAIL_ENTRIES: TrailEntry[] = [
  {
    ref: "jgwill/Miadi#250",
    title: "Hermes Agent runtime boundary",
    track: "boundary",
    summary:
      "The meta anchor — the runtime boundary at runtime/hermes-agent. Still open, and now populated: what was a named folder is a pinned submodule running live on two hosts.",
    route: "/docs/miadi-agent",
  },
  {
    ref: "jgwill/Miadi#254",
    title: "Submodule fork policy and pin",
    track: "boundary",
    summary:
      "Adopted in ep141. No Miadi fork is registered and none is needed — every Miadi-specific behavior lives in the adapter layer, so the pin record sits parent-side at runtime/hermes-agent.miadi-pin.",
  },
  {
    ref: "jgwill/Miadi#258",
    title: "Untracked-file sync safety",
    track: "discipline",
    summary:
      "The rule that let Yaupon install into a dirty Termux home byte-identically. Untracked files alone are not a destructive condition, and the owner's work is never the install's business.",
    route: "/docs/mighty-eagle/yaupon",
  },
  {
    ref: "jgwill/Miadi#493",
    title: "ep141 — the episode",
    track: "herd",
    summary:
      "The episode this whole surface transcribes. Six commits over 2026-07-18 took the boundary from named to running.",
  },
  {
    ref: "jgwill/Miadi#496",
    title: "Deployment topology",
    track: "herd",
    summary: "Daemon install, systemd user unit, and the reversible off-switch.",
    route: "/docs/mighty-eagle/topology",
  },
  {
    ref: "jgwill/Miadi#456",
    title: "Gateway webhook ingress",
    track: "herd",
    summary: "GitHub to daemon: HMAC-V2 signing, delivery dedup, trigger allowlist, detached fallback.",
    route: "/docs/mighty-eagle/ingress",
  },
  {
    ref: "jgwill/Miadi#349",
    title: "Plugin tool surface",
    track: "herd",
    summary:
      "Eight tools across two capability tiers — the first realized row of the provider-native extension surface matrix.",
    route: "/docs/mighty-eagle/tools",
  },
  {
    ref: "jgwill/Miadi#497",
    title: "Receipted delegation and routing",
    track: "herd",
    summary: "Herd calls, correlated receipts, retry backoff, and the herdr landing strip.",
    route: "/docs/mighty-eagle/delegation",
  },
  {
    ref: "jgwill/Miadi#498",
    title: "Yaupon device runtime",
    track: "herd",
    summary: "How a Termux device joins the herd at the pin, oneshot-first.",
    route: "/docs/mighty-eagle/yaupon",
  },
  {
    ref: "jgwill/Miadi#499",
    title: "Package substrate map",
    track: "herd",
    summary: "The load-bearing packages, their seams, and the three policies that keep them coherent.",
    route: "/docs/mighty-eagle/substrate",
  },
  {
    ref: "jgwill/Miadi#467",
    title: "Package dependency truth rules",
    track: "discipline",
    summary:
      "Why the substrate map names real versions read from real manifests — a stale index already misled two published briefs.",
    route: "/docs/mighty-eagle/substrate",
  },
  {
    ref: "jgwill/Miadi#501",
    title: "Episode-number collisions",
    track: "platform",
    summary:
      "Episode identity across the chronicle — the register that keeps two episodes from claiming one number.",
  },
  {
    ref: "jgwill/Miadi#502",
    title: "Honcho memory register",
    track: "platform",
    summary:
      "The memory-provider register documented under app/docs/memory — the platform-side continuity surface alongside the herd's own ledger.",
  },
]

export interface TranscendenceRow {
  prior: string
  current: string
}

export const SHAPE_SHIFT: TranscendenceRow[] = [
  {
    prior: "A deployment that one host performed.",
    current: "A herd of pinned runtimes, every member on 06c72970.",
  },
  {
    prior: "A shape one operator remembered.",
    current: "A transcription any operator reads to raise the same daemon anywhere.",
  },
  {
    prior: "One daemon meeting many trust levels with the same hands.",
    current: "Two toolsets bound per channel of origin, in config.",
  },
  {
    prior: "Cross-device work that left no trace.",
    current: "Correlated receipts in a ledger any member can read.",
  },
]

export const TRAIL_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#493", "ep141 — the episode"],
  ["jgwill/Miadi#250", "Runtime boundary — the meta anchor"],
]
