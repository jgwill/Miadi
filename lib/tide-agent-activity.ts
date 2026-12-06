/* Following an agent after the cockpit has written to it: is it still working,
 * and has it answered?
 *
 * React-free and fetch-free, like lib/tide-pane-identity.ts, so the rules are
 * asserted directly (tests/tide-agent-activity.test.mjs).
 *
 * Two busy signals. A Claude or Codex TUI shows "esc to interrupt" on its
 * status line for as long as a turn runs (the one the pane-write guard
 * trusts). A narrow pane cuts that line short ("· esc …" at 57 columns), so
 * Claude's spinner counts too: a glyph at the start of a line, then one verb
 * ending in "…" ("✽ Cerebrating… (running UserPromptSubmit hooks… 3/4 · 3s)").
 * An answered turn swaps it for a past tense ("✻ Cooked for 18s · done 7:36 PM").
 *
 * Code Mode decouples the turn from the work (jgwill/Miadi#1119): the REPL answers with a
 * receipt, "(dispatched #N)", and the script runs on after the turn has ended, with an idle
 * screen. The screen cannot say so; the transcript can. A script whose receipt was read and
 * whose output has not arrived (tide-runtime `read_dialogue`: `script: N`, `pending`) is work,
 * in any entry of the dialogue, not only the last.
 *
 * Ref: jgwill/Miadi#381
 */

const CLAUDE_SPINNER = /^[·✢✳✶✻✽*] [^\s…]+…/m

export function isAgentBusy(screen: string | null | undefined): boolean {
  return typeof screen === "string" && (/esc to interrupt/i.test(screen) || CLAUDE_SPINNER.test(screen))
}

/** What this file reads of a dialogue entry (lib/tide-session-frame.ts FrameEntry). */
export interface ActivityEntry {
  role: string
  tools?: { script?: number; pending?: boolean }[]
}

/** A dispatched Code Mode script still runs: its receipt was read and its output has not arrived. */
export function scriptRuns(entries: readonly ActivityEntry[] | null | undefined): boolean {
  return (entries ?? []).some((e) => e.role === "tools" && (e.tools ?? []).some((t) => !!t.pending && (t.script ?? 0) > 0))
}

/** Busy for the follow: the screen's signal, or a script of the session still running (jgwill/Miadi#1119). */
export function isSessionBusy(screen: string | null | undefined, entries?: readonly ActivityEntry[] | null): boolean {
  return isAgentBusy(screen) || scriptRuns(entries)
}

/** sent: written, not yet seen working · working: turn running · done: answered · timeout: gave up watching */
export type FollowPhase = "sent" | "working" | "done" | "timeout"

export interface FollowState {
  phase: FollowPhase
  startedAt: number
  sawBusy: boolean
  /** Consecutive polls that found the agent not busy. */
  idleStreak: number
  checkedAt: number
}

export const FOLLOW_POLL_MS = 2500
export const FOLLOW_TIMEOUT_MS = 15 * 60_000
/**
 * A turn can finish between two polls and never be seen busy (a two-second
 * answer). After this long with idle screens only, it counts as answered; any
 * slower start would have shown "esc to interrupt" by then.
 */
export const FOLLOW_QUICK_TURN_MS = 6_000

export function startFollow(now: number): FollowState {
  return { phase: "sent", startedAt: now, sawBusy: false, idleStreak: 0, checkedAt: now }
}

export function isFollowing(s: FollowState | null | undefined): boolean {
  return Boolean(s) && (s!.phase === "sent" || s!.phase === "working")
}

/** Fold one poll into the state. `done` and `timeout` are terminal. */
export function nextFollow(s: FollowState, busy: boolean, now: number): FollowState {
  if (!isFollowing(s)) return s
  const expired = now - s.startedAt > FOLLOW_TIMEOUT_MS
  if (busy) {
    return { ...s, phase: expired ? "timeout" : "working", sawBusy: true, idleStreak: 0, checkedAt: now }
  }
  const idleStreak = s.idleStreak + 1
  const idle = { ...s, idleStreak, checkedAt: now }
  // Two idle screens in a row, not one: a status line can blink between frames.
  if (s.sawBusy && idleStreak >= 2) return { ...idle, phase: "done" }
  if (!s.sawBusy && idleStreak >= 2 && now - s.startedAt >= FOLLOW_QUICK_TURN_MS) return { ...idle, phase: "done" }
  if (expired) return { ...idle, phase: "timeout" }
  return idle
}
