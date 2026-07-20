export interface StatusPill {
  label: string
  value: string
}

/** runtime/hermes-agent.miadi-pin · STATUS.md:26-31 · herd-runtime/README.md */
export const HUB_STATUS: StatusPill[] = [
  { label: "Pin", value: "06c72970 · NousResearch/hermes-agent" },
  { label: "Hermes", value: "v0.18.2 (2026.7.7.2)" },
  { label: "Episode", value: "ep141 · jgwill/Miadi#493 · 2026-07-18" },
  { label: "Herd", value: "MightyEagle (eury) · Yaupon (Ilex)" },
  { label: "Specs", value: "6 adopted · herd-runtime/01–06" },
]

export const HUB_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#493", "ep141 — the episode this surface transcribes"],
  ["jgwill/Miadi#250", "Hermes Agent runtime boundary — the meta anchor"],
  ["jgwill/Miadi#254", "Submodule fork policy and pin"],
]
