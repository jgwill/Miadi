/**
 * A companion that runs, as the pages say it (jgwill/Miadi#1197). Types, words and the name of a
 * companion's session, with no server code: the card in the browser and the server's door share them.
 */

import type { HandoffTarget } from "@/app/chronicle/lib/handoff"

/**
 * `starting`: its session runs and its listener is not armed yet. `waking`: a message waits for it to wake.
 * `answered`: its reply is posted and it listens again in a moment. The others are the listener's own.
 */
export type CompanionRunState = "starting" | "listening" | "answering" | "answered" | "waking" | "away"

export interface RunningCompanion {
  /** Where its conversation is: the episode's folder, or the conversation's path in a ceremony. */
  place: string
  seat: string
  /** The companion's name: "Mia". */
  name: string
  state: CompanionRunState
  /** The episode's own companion, in its root ceremony. */
  own: boolean
  ceremony?: string
  /** What tells one ceremony from another in a list; the reader's page writes the day. */
  held?: { type: string; timestamp: string; circle?: { id: string; name: string } }
  /** Who talks with it. */
  people: string[]
  /** When its conversation, or its session, started. */
  at?: string
  /** Its tmux session, as tide names it. */
  session?: string
  /** Its pane in this Miadi's cockpit; absent when its session does not run. */
  paneHref?: string
  /** The phone page first, then the cockpit, each with its QR code. */
  targets: HandoffTarget[]
}

export interface RunningCompanionsAnswer {
  companions: RunningCompanion[]
  /** False when the companion's phone service did not answer, so what runs is not known. */
  answered: boolean
}

/** Its state, in a sentence a person reads at a glance. */
export function sayRunState({ name, state }: Pick<RunningCompanion, "name" | "state">): string {
  switch (state) {
    case "starting":
      return `${name} is starting`
    case "listening":
      return `${name} is listening`
    case "answering":
      return `${name} is answering`
    case "answered":
      return `${name} has answered`
    case "waking":
      return `${name} has a message waiting`
    case "away":
      return `${name} is away`
  }
}

/** The last state that was known, once the phone service stopped answering: "Mia was listening when last asked". */
export function sayLastState(companion: Pick<RunningCompanion, "name" | "state">): string {
  return `${sayRunState(companion).replace(/ is (\w+)$/, " was $1").replace(/ has /, " had ")} when last asked`
}

/** What the person can expect, under the state. */
export function sayWhatNext({ name, state }: Pick<RunningCompanion, "name" | "state">): string {
  switch (state) {
    case "starting":
      return "This takes about a minute. You can open its page now."
    case "listening":
      return ""
    case "answering":
      return "The answer comes on its page."
    case "answered":
      return `${name} listens again in a moment.`
    case "waking":
      return `${name} reads it as soon as its session is free.`
    case "away":
      return `A message on its page brings ${name} back.`
  }
}

/** The part of a page that asks again sooner: something is about to change. */
export function isChanging(state: CompanionRunState): boolean {
  return state === "starting" || state === "waking" || state === "answered"
}

const SESSION = /^episode-(\d+)-(?:(\d{10})-)?([a-z][a-z0-9]*)-companion$/

/** The episode, the conversation's stamp and the seat a companion's session is named for; null for any other session. */
export function companionOfSessionName(session: string | null | undefined): { episode: number; stamp?: string; seat: string } | null {
  const found = SESSION.exec(session ?? "")
  return found ? { episode: Number(found[1]), ...(found[2] ? { stamp: found[2] } : {}), seat: found[3]! } : null
}
