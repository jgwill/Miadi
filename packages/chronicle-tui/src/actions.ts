/**
 * The action registry (D6 of the proposal on jgwill/Miadi#706).
 *
 * Every operation the browser offers is one entry: a key, a label, when it
 * applies, and a function that calls the door that already owns the
 * operation. The key bar is drawn from this list, so an action added here
 * appears on screen with no other change.
 *
 * Version 1 registers reading actions. Writes (answering an attention item,
 * adding a review, relating an inquiry, lineage, taking a turn in a talking
 * circle, steering a tide pane) join the same list, each through its own
 * existing door, and declare `effect: "write"` so a host can gate them.
 */

import type { Key } from "ink"
import type { Destination, EpisodeStatus, TextReference } from "@miadi/inquiry-weave"
import type { VesselHit } from "@miadi/episode-vessel"
import { episodeDoors, episodeOfReference, phoneDoor, proof, referenceDoors, type Chronicle, type Doors } from "./data.js"
import type { EpisodeRow } from "./model.js"

export type View = "list" | "files" | "file" | "hits"

export type Overlay =
  | { type: "doors"; doors: Doors; selected: number }
  | { type: "qr"; title: string; door: Destination; invert: boolean }
  | { type: "proof"; episode: string; status?: EpisodeStatus; error?: string }
  | { type: "help" }

export interface ActionContext {
  view: View
  chronicle: Chronicle
  /** The episode in focus, in any view. */
  episode?: EpisodeRow
  /** A file inside that episode: the one selected in the file list, or the one open. */
  file?: string
  /** The reference selected in an open file. */
  reference?: TextReference
  /** The search hit selected. */
  hit?: VesselHit
  show: (overlay: Overlay | null) => void
  status: (message: string) => void
  /** Select an episode in the list and open its files. */
  jumpTo: (name: string) => void
}

export interface ChronicleAction {
  id: string
  /** The key as the key bar shows it. */
  key: string
  /** A word or two for the key bar. */
  label: string
  /** What the help overlay says it does, when the label is not enough. */
  description?: string
  matches: (input: string, key: Key) => boolean
  available: (context: ActionContext) => boolean
  effect: "read" | "write"
  run: (context: ActionContext) => void | Promise<void>
}

/** What `o` and `r` act on: the selected reference, else the file, else the episode. */
async function doorsFor(context: ActionContext): Promise<Doors | null> {
  if (context.reference) return referenceDoors(context.chronicle, context.reference)
  if (!context.episode) return null
  return episodeDoors(context.chronicle, context.episode.name, context.file)
}

export const doorsAction: ChronicleAction = {
  id: "doors",
  key: "o",
  label: "doors",
  description: "the room, the wheel and the vessel for what is in focus, as links",
  effect: "read",
  matches: (input) => input === "o",
  available: (context) => Boolean(context.episode || context.reference),
  run: async (context) => {
    const doors = await doorsFor(context)
    if (!doors || doors.doors.length === 0) return context.status("No door resolves for this.")
    context.show({ type: "doors", doors, selected: 0 })
  },
}

export const qrAction: ChronicleAction = {
  id: "qr",
  key: "r",
  label: "QR",
  description: "the door a phone can open, as a QR code",
  effect: "read",
  matches: (input) => input === "r",
  available: (context) => Boolean(context.episode || context.reference),
  run: async (context) => {
    const doors = await doorsFor(context)
    const door = doors ? phoneDoor(doors.doors) : undefined
    if (!doors || !door) return context.status("No door resolves for this.")
    context.show({ type: "qr", title: doors.title, door, invert: false })
  },
}

export const proofAction: ChronicleAction = {
  id: "proof",
  key: "p",
  label: "proof",
  description: "the five-stage proof: created, committed, pushed, registered, receipt (git and the wheel)",
  effect: "read",
  matches: (input) => input === "p",
  available: (context) => Boolean(context.episode) && context.view !== "file",
  run: async (context) => {
    const episode = context.episode!.name
    context.show({ type: "proof", episode })
    try {
      context.show({ type: "proof", episode, status: await proof(context.chronicle.root, episode) })
    } catch (error) {
      context.show({ type: "proof", episode, error: (error as Error).message })
    }
  },
}

export const followAction: ChronicleAction = {
  id: "follow",
  key: "Enter",
  label: "follow",
  description: "follow the selected reference: an episode opens, a ceremony or circle shows its doors",
  effect: "read",
  matches: (_input, key) => key.return,
  available: (context) => context.view === "file" && Boolean(context.reference),
  run: async (context) => {
    const ref = context.reference!
    if (ref.kind === "chronicle") {
      const name = episodeOfReference(context.chronicle.rows, ref.uri)
      if (name) return context.jumpTo(name)
      return context.status(`${ref.uri} names no single episode here.`)
    }
    const doors = await referenceDoors(context.chronicle, ref)
    context.show({ type: "doors", doors, selected: 0 })
  },
}

export const DEFAULT_ACTIONS: readonly ChronicleAction[] = [followAction, doorsAction, qrAction, proofAction]

/** The first action this key press triggers here, if any. */
export function actionFor(
  actions: readonly ChronicleAction[],
  input: string,
  key: Key,
  context: ActionContext,
): ChronicleAction | undefined {
  return actions.find((action) => action.matches(input, key) && action.available(context))
}
