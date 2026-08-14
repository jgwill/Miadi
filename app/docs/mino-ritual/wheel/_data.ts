/**
 * Data for /docs/mino-ritual/wheel — the MinoSteeringDay machine as a page.
 *
 * Every row was read from the live stateloom definition (miadi.mino/
 * MinoSteeringDay) on the date in VERIFIED_ON, and each state cites the
 * MINO.md section it renders. Nothing here is remembered. When a claim can
 * no longer be verified, it moves to OPEN_GATES rather than being quietly
 * dropped — the same contract /docs/stcbot holds.
 */

export const VERIFIED_ON = "2026-08-03"

export const MACHINE_ID = "miadi.mino/MinoSteeringDay"

export const WHEEL_STATUS: { label: string; value: string }[] = [
  { label: "machine", value: MACHINE_ID },
  { label: "states", value: "14 — 13 normal, day_closed final" },
  { label: "events", value: "24" },
  { label: "pulled", value: `live definition, ${VERIFIED_ON}` },
  { label: "constitution", value: "MINO.md, section by section" },
]

export type WheelState = {
  name: string
  final?: boolean
  description: string
  minoRef: string
}

/** The fourteen states, in the order the day meets them. */
export const STATES: WheelState[] = [
  {
    name: "open_gate",
    description:
      "The session's first act: run the handoff script and read it whole, then tail the deletion watch. Nothing else starts until both have been looked at.",
    minoRef: "§13",
  },
  {
    name: "closing_yesterday",
    description:
      "The handoff exited 1 — yesterday is not closed. Closing it is task one, before steering, before charts, before anything.",
    minoRef: "§13",
  },
  {
    name: "investigating_deletion",
    description:
      "The deletion watch logged an unstaged deletion of tracked files. It is investigated before it can ride into a commit.",
    minoRef: "§13",
  },
  {
    name: "reading_inheritance",
    description:
      "Yesterday's branch is read in full messages, and its most confident prescription is measured by running the command it stands on — before any work.",
    minoRef: "§7g",
  },
  {
    name: "advancing_work",
    description:
      "The standing state: charts listed and continued, briefs telescoped onto charts with the choice named. Most of the day is spent here, and most transitions return here.",
    minoRef: "§2 · §7b · §7d",
  },
  {
    name: "triaging_mention",
    description:
      "A routed mention is triaged. A triage ends with the key written and the work moved — self, delegate, or human — never a chart in place of an action.",
    minoRef: "§3",
  },
  {
    name: "dispatching_lane",
    description:
      "Lane-shaped work gets its own context: a brief carrying the four owed items with same-turn-verified facts, delivery confirmed by reading the pane back, the wait armed in the same turn.",
    minoRef: "§3b · §3c",
  },
  {
    name: "checking_lane_marks",
    description:
      "The wait woke. The pane is ignored; the three completion marks are checked — triage key, chart step, vessel findings. Pane state is not work state.",
    minoRef: "§3c",
  },
  {
    name: "holding_for_william",
    description:
      "The decision is his. The held item exists as an action step — or it was not held — and the seat continues other standing work rather than answering in his voice.",
    minoRef: "§8 · §10",
  },
  {
    name: "recording_mmot",
    description:
      "His evaluative feedback becomes an MMOT phase in the same turn it is spoken, verbatim; corrective actions become action steps automatically.",
    minoRef: "§11",
  },
  {
    name: "greeting_the_owner",
    description:
      "A shared surface was named. The owner is found first, and the change lands through the owner's interface, never beside it — one healer must remain.",
    minoRef: "§14",
  },
  {
    name: "speaking_to_the_walk",
    description:
      "A voice message is published with a return address that matches where the seat actually sits — a voice that cannot be answered is not published as a conversation.",
    minoRef: "§4",
  },
  {
    name: "close_gate",
    description:
      "Status in every repo touched, commit, push, the PR with the day's story, the recommit-or-redirect phase — ending at the verified session-end hook, not at the PR.",
    minoRef: "§13 · §13b · §13c",
  },
  {
    name: "day_closed",
    final: true,
    description:
      "Final. The day was closed by the one who had it; the successor's open-gate should find exit 0.",
    minoRef: "§13b",
  },
]

export type Gate = { title: string; detail: string; evidence: string }

/**
 * Named, not hidden. The first entry is the correction this page exists to
 * carry: the measured count against the remembered one.
 */
export const OPEN_GATES: Gate[] = [
  {
    title: "Briefs said 13 states; the machine says 14",
    detail:
      "The live definition was pulled on 2026-08-03 and counts 14 states — 13 normal plus day_closed, which is final. Earlier briefs undercounted by omitting the final state. This page carries the measured count with its provenance, so the correction documents itself.",
    evidence: "stateloom get_definition — miadi.mino/MinoSteeringDay, pulled 2026-08-03",
  },
  {
    title: "The diagram's guards are shortened",
    detail:
      "The stateloom export carries full bracketed conditions on many transitions — some over thirty words. The const embeds shortened guards so the diagram stays readable; the full conditions live in the machine definition, and the states table cites the MINO § each condition comes from.",
    evidence: "_diagrams.ts header comment · the stateloom mermaid export of 2026-08-03",
  },
  {
    title: "The machine describes; nothing enforces it",
    detail:
      "No runtime walks this machine. It is the seat's constitution rendered measurable; the walker is the seat itself, and drift between MINO.md and the definition is found by reading, not by a failing check.",
    evidence: "no code imports the definition — the const on this page is a committed snapshot",
  },
]

/**
 * The single source for the Asterion door. The landing page's Act III card
 * and this page's panel both read it: while href is null both render status
 * only, and the link lands everywhere at once when a public URL exists.
 * Publishing the repository itself remains a §8-reserved human act.
 */
export const ASTERION: { label: string; href: string | null; status: string } = {
  label: "Asterion",
  href: null,
  status: "incubating",
}
