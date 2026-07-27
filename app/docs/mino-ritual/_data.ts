/**
 * Data for /docs/mino-ritual. Kept beside the page rather than inlined so the
 * page reads as a document and the facts stay editable without touching markup.
 *
 * Every status value below was read from the running system on 2026-07-27.
 * Ref: rispecs/mino-session-ritual/SPEC.md
 */

export const RITUAL_STATUS: { label: string; value: string }[] = [
  { label: "seat", value: "🌿 Mino-Bimaadizi-Daa" },
  { label: "session", value: "tmux stcbot" },
  { label: "movements", value: "4, walked sunwise" },
  { label: "primer", value: "scripts/start-mino-session.sh" },
  { label: "spec", value: "rispecs/mino-session-ritual/" },
]

/** Direction colours carried forward from the seat's existing artefacts. */
const EAST = "#d9a94a"
const SOUTH = "#c9695e"
const WEST = "#8b98a8"
const NORTH = "#93aeb6"
const CENTER = "#9a8cb2"

export interface Movement {
  direction: string
  glyph: string
  title: string
  body: string
  gate: string
  color: string
}

export const MOVEMENTS: Movement[] = [
  {
    direction: "EAST",
    glyph: "🌅",
    title: "Open — see what is, before touching anything",
    body:
      "Read the newest file in docs/days/ — the last session's close, written so tomorrow does not re-derive what today already learned. Then read the branch it names and report where we start. Verify only what you are about to change.",
    gate: "the human has read the orientation back. Nothing is merged before this.",
    color: EAST,
  },
  {
    direction: "SOUTH",
    glyph: "🔥",
    title: "Carry over — merge yesterday, cut today",
    body:
      "Move main's ref to yesterday's branch without a checkout, because STC*.md and .coaia/*.jsonl are appended to by the running webhook and will be dirty. Do not stash them, do not commit them. Then cut today's branch and push it.",
    gate: "git ls-remote origin main shows the new tip. Believe the remote, not the local ref.",
    color: SOUTH,
  },
  {
    direction: "WEST",
    glyph: "🌊",
    title: "Work — receive, act, record",
    body:
      "Mentions arrive by being typed into the pane. Do that seat's work — a few minutes, preparing the next step, not finishing the whole thing — then write the outcome into stc:triage:* and stop. Hold the day's received work as charts, one per originating project, so steering from many repos stays segmented and its relations stay visible.",
    gate: "the rebuild gate, below — an HTTP status from the running server, not a green typecheck.",
    color: WEST,
  },
  {
    direction: "NORTH",
    glyph: "❄️",
    title: "Close — leave a first move, not a summary",
    body:
      "Write the day file: what this branch carries, what is verified with the command that proves each claim, what is open with waiting-on-a-human named as waiting rather than as failing, and where tomorrow starts in one sentence and one path. The lived side goes to ~/workspace/.mino/ — the diary is the original, chat is a rendering.",
    gate: "git ls-tree before believing anything was committed.",
    color: NORTH,
  },
]

export interface Seat {
  handle: string
  label: string
  direction: string
  vai: string
  role: string
  file: string
  color: string
}

export const SEATS: Seat[] = [
  {
    handle: "@stc",
    label: "the router",
    direction: "CENTER",
    vai: "bimaadad",
    role:
      "The switchboard. Decides which aspect this truly belongs to, ranks them when more than one fits, and does not do that aspect's work itself.",
    file: "STC.md · reachable only from the API and console",
    color: CENTER,
  },
  {
    handle: "@stcgoal",
    label: "the goal keeper",
    direction: "EAST",
    vai: "bimaadizi",
    role:
      "Holds it as a structural tension chart: desired outcome, current reality, and two or three action steps ordered so earlier ones make later ones easier.",
    file: "STCGOAL.md",
    color: EAST,
  },
  {
    handle: "@stcissue",
    label: "the observation triage",
    direction: "SOUTH",
    vai: "danakii",
    role:
      "Not a GitHub issue — a way to say this is not yet what we want. Classifies, drafts the next move verbatim, and posts nothing itself.",
    file: "STCISSUE.md · 59 of 68 dispatches land here",
    color: SOUTH,
  },
  {
    handle: "@stcmastery",
    label: "the mastery tracker",
    direction: "NORTH",
    vai: "mino-bimaadizi",
    role:
      "Finds the capability inside the request, names who must master it and the honest current level, then says what reproducible form it should crystallize into.",
    file: "STCMASTERY.md",
    color: NORTH,
  },
  {
    handle: "@stckin",
    label: "the kinship keeper",
    direction: "WEST",
    vai: "bimaadad",
    role:
      "Holds relations in the governed vocabulary: the edge, its two ends, the obligation, and what flows back. Marks each HELD or ASKED — an honest question is a valid answer here.",
    file: "STCKIN.md · vocabulary from the medicine-wheel kinship registry",
    color: WEST,
  },
]

export const RITUAL_ISSUE_REFS: { issue: string; label?: string }[] = [
  { issue: "jgwill/Miadi#549", label: "entity birth · ep297" },
  { issue: "jgwill/Miadi#561", label: "read path & store-mention" },
]
