/**
 * A session's place in a ceremony, as the pages say it (jgwill/Miadi#1124). Types and words, with no server code:
 * the doors and the browser share them.
 *
 * The seven states are drawn in Episode 583. A person reads three things in them: the session runs, it ended and can
 * come back, or its work is back. What runs is what the record says: a session whose machine lost its power wrote no
 * end, and is said to run until it comes back.
 */

import { formatWhen, type WhenOptions } from "@/lib/ceremony-view"

export interface SeatParticipation {
  id: string
  ceremony_id: string
  role?: string
  state?: string
  speaks_as?: string
  joined_at?: string
  left_at?: string
  session_type?: string
  session?: { session_id?: string; agent?: string; host?: string; tmux?: string }
}

/** What a door adds to a participation for its reader. */
export interface SeatView {
  /** Whose voice the session carries. A human's name here is the account's, never the person speaking. */
  who?: { name: string; being: "human" | "agent" }
  /** `miadi-tmux://<account>@<host>:<session>`; absent when the record does not say in which account it runs. */
  address?: string
  /** This site's cockpit shows the reader that account, so the address opens here. */
  opens?: boolean
}

/** What a session's own record says of a ceremony it takes part in. */
export interface CeremonyHeld {
  type: string
  timestamp: string
  circle?: { id: string; name: string }
}

export type SeatRun = "proposed" | "running" | "waiting" | "ended" | "returned" | "closed"

export function seatRun({ state, left_at }: Pick<SeatParticipation, "state" | "left_at">): SeatRun {
  if (state === "Returned") return "returned"
  if (state === "Closed") return "closed"
  if (state === "Proposed") return "proposed"
  if (state === "Suspended" || left_at) return "ended"
  return state === "Waiting" ? "waiting" : "running"
}

export const SEAT_RUN_WORDS: Record<SeatRun, string> = {
  proposed: "proposed, not started",
  running: "running",
  waiting: "running, waits for a person",
  ended: "ended, can come back",
  returned: "its work is back",
  closed: "closed",
}

/** True while it takes part now: those come first in a list. */
export const seatRuns = (run: SeatRun): boolean => run === "running" || run === "waiting"

/** An agent by its name, and a person as their account: the person did not speak there. */
export function seatVoice(who: SeatView["who"]): string {
  if (!who) return "an account"
  return who.being === "agent" ? who.name : `${who.name}’s account`
}

/** Why a session shows no address, for the reader who looks for one: what its record leaves out, and no guess at where it ran. */
export function whyNoAddress({ session }: SeatParticipation): string {
  if (!session?.tmux) return "no address: no tmux session is recorded"
  if (!session.host) return "no address: no host is recorded"
  return "no address: its account is not recorded"
}

/** A moment by its day and its hour, the day left out when it is today: a day that is over keeps the hour, which tells its sessions apart. */
export function momentOf(iso: string | undefined, options: WhenOptions = {}): { day: string; hour: string; words: string } | null {
  if (!iso || Number.isNaN(Date.parse(iso))) return null
  const { label } = formatWhen(iso, options)
  const hour = new Intl.DateTimeFormat(options.locale, { timeZone: options.timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(iso))
  return { day: label === hour ? "" : label, hour, words: label === hour ? hour : `${label}, ${hour}` }
}

/** "since 6:43 PM", "since Yesterday, 1:00 PM", "Yesterday, 1:00 PM to 3:00 PM". */
export function seatWhen({ joined_at, left_at, state }: SeatParticipation, options: WhenOptions = {}): string {
  const from = momentOf(joined_at, options), to = momentOf(left_at, options)
  if (!from) return to ? `until ${to.words}` : ""
  if (state === "Proposed") return from.words
  if (!to) return `since ${from.words}`
  return `${from.words} to ${to.day === from.day ? to.hour : to.day ? to.words : `today, ${to.hour}`}`
}

/** Those that wait for a person, then those that run, then the newest. */
export function orderSeats<T extends SeatParticipation>(seats: readonly T[]): T[] {
  const rank = (seat: T) => ["waiting", "running"].indexOf(seatRun(seat)) >>> 0
  return [...seats].sort((a, b) => rank(a) - rank(b) || (b.joined_at ?? "").localeCompare(a.joined_at ?? ""))
}
