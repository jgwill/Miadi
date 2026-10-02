/**
 * The action registry (D6 of the proposal on jgwill/Miadi#706).
 *
 * Every operation the browser offers is one entry: a key, a label, when it
 * applies, and a function that calls the door that already owns the
 * operation. The key bar is drawn from this list, so an action added here
 * appears on screen with no other change.
 *
 * Reading actions come first. Writes (answering attention, holding a review,
 * and next taking a turn in a talking circle or steering a tide pane) join the
 * same list through their existing doors and declare `effect: "write"`; they
 * are offered only when the app accepted a token.
 */

import type { Key } from "ink"
import type { Destination, EpisodeStatus, TextReference } from "@miadi/inquiry-weave"
import type { VesselHit } from "@miadi/episode-vessel"
import {
  ApiError,
  addReview,
  ceremonyCard,
  circleCard,
  type CeremonyCard,
  type CircleCard,
  type MiadiApi,
  type Reader,
} from "./api.js"
import { loadEpisodePanel, type AttentionView, type BoardItem } from "./attention.js"
import { episodeDoors, episodeOfReference, phoneDoor, proof, referenceDoors, type Access, type Chronicle, type Doors } from "./data.js"
import type { EpisodeRow } from "./model.js"
import { cleanLine } from "./text.js"

export type View = "list" | "files" | "file" | "hits" | "attention"

export type Overlay =
  | { type: "doors"; doors: Doors; selected: number }
  | { type: "qr"; title: string; door: Destination; invert: boolean }
  | { type: "proof"; episode: string; status?: EpisodeStatus; error?: string }
  | { type: "help" }
  | { type: "panel"; episode: string; items: BoardItem[]; parseError?: string; view: AttentionView; selected: number }
  | { type: "item"; item: BoardItem }
  | { type: "card"; card: CeremonyCard | CircleCard; doors: Doors }
  | {
      type: "input"
      title: string
      hint?: string
      value: string
      busy?: boolean
      error?: string
      /** Sends the value; resolves to the line the status bar shows. */
      submit: (value: string) => Promise<string>
      /** Runs once it has been sent and this input closed (a refresh, say). */
      after?: () => void | Promise<void>
    }

export interface ActionContext {
  view: View
  chronicle: Chronicle
  /** The episodes this reader sees. */
  rows: readonly EpisodeRow[]
  access: Access
  /** The episode in focus, in any view. */
  episode?: EpisodeRow
  /** A file inside that episode: the one selected in the file list, or the one open. */
  file?: string
  /** The reference selected in an open file. */
  reference?: TextReference
  /** The search hit selected. */
  hit?: VesselHit
  /** Open an overlay on top of the others; returns its id. */
  open: (overlay: Overlay) => number
  /** Replace overlay `id` with another, only while it is still on top. */
  replace: (id: number, overlay: Overlay) => boolean
  /** The id of the overlay on top, or 0 when none is open. */
  topId: () => number
  status: (message: string) => void
  /** Select an episode in the list and open its files; Esc comes back. */
  jumpTo: (name: string) => void
  /** The Miadi app, when one answers. Writes go through it. */
  api?: MiadiApi | null
  /** Who the app says is reading, when a token is set. */
  reader?: Reader | null
  /** The app would record an attention answer or a review from this reader. */
  mayAnswer?: boolean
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

/**
 * Show a result only if nothing was opened or closed since the action began:
 * a reader who pressed Esc meanwhile does not get the overlay back
 * (jgwill/Miadi#706 UI review, F6).
 */
function whenStill(context: ActionContext): (overlay: Overlay) => void {
  const base = context.topId()
  return (overlay) => {
    if (context.topId() === base) context.open(overlay)
  }
}

/** What `o` and `r` act on: the selected reference, else the file, else the episode. */
async function doorsFor(context: ActionContext): Promise<Doors | null> {
  if (context.reference) return referenceDoors(context.chronicle, context.reference, context.rows)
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
  available: (context) => Boolean(context.episode || context.reference) && context.view !== "attention",
  run: async (context) => {
    const show = whenStill(context)
    const doors = await doorsFor(context)
    if (!doors || doors.doors.length === 0) return context.status("No door resolves for this.")
    show({ type: "doors", doors, selected: 0 })
  },
}

export const qrAction: ChronicleAction = {
  id: "qr",
  key: "r",
  label: "QR",
  description: "the door a phone can open, as a QR code",
  effect: "read",
  matches: (input) => input === "r",
  available: (context) => Boolean(context.episode || context.reference) && context.view !== "attention",
  run: async (context) => {
    const show = whenStill(context)
    const doors = await doorsFor(context)
    const door = doors ? phoneDoor(doors.doors) : undefined
    if (!doors || !door) return context.status("No door resolves for this.")
    show({ type: "qr", title: doors.title, door, invert: false })
  },
}

export const proofAction: ChronicleAction = {
  id: "proof",
  key: "p",
  label: "proof",
  description: "the five-stage proof: created, committed, pushed, registered, receipt (git and the wheel)",
  effect: "read",
  matches: (input) => input === "p",
  available: (context) => Boolean(context.episode) && (context.view === "list" || context.view === "files" || context.view === "hits"),
  run: async (context) => {
    const episode = context.episode!.name
    const id = context.open({ type: "proof", episode })
    try {
      context.replace(id, { type: "proof", episode, status: await proof(context.chronicle.root, episode) })
    } catch (error) {
      context.replace(id, { type: "proof", episode, error: (error as Error).message })
    }
  },
}

export const followAction: ChronicleAction = {
  id: "follow",
  key: "Enter",
  label: "follow",
  description: "follow the selected reference: an episode opens; a foundation shows its doors; a ceremony or circle shows what your seat allows, or its pages",
  effect: "read",
  matches: (_input, key) => key.return,
  available: (context) => context.view === "file" && Boolean(context.reference),
  run: async (context) => {
    const ref = context.reference!
    if (ref.kind === "chronicle") {
      const name = episodeOfReference(context.rows, ref.uri)
      if (name) return context.jumpTo(name)
      return context.status(`${cleanLine(ref.uri)} names no single episode you can see.`)
    }
    const show = whenStill(context)
    const doors = await referenceDoors(context.chronicle, ref, context.rows)
    if (ref.kind === "foundation") return show({ type: "doors", doors, selected: 0 })
    // A card is what a person's seat allows; the writer token is no seat.
    if (context.api?.asPerson && context.api.accepted !== false) {
      const id = ref.uri.replace(/^miadi-(ceremony|circle):/i, "")
      try {
        const card = ref.kind === "ceremony" ? await ceremonyCard(context.api, id) : await circleCard(context.api, id)
        return show({ type: "card", card, doors })
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        context.status(error.status === 404 ? `The wheel holds no ${ref.kind} ${cleanLine(id)}.` : `Your seat does not open this ${ref.kind} (HTTP ${error.status}).`)
      }
    } else if (context.api?.signed) {
      context.status(`A ${ref.kind} card shows what your seat allows: set MIADI_PERSON_TOKEN.`)
    }
    show({ type: "doors", doors, selected: 0 })
  },
}

export const attentionAction: ChronicleAction = {
  id: "attention",
  key: "a",
  label: "attention",
  description: "the episode's attention items, open and answered, with what each question cites",
  effect: "read",
  matches: (input) => input === "a",
  available: (context) => Boolean(context.episode) && context.view !== "attention",
  run: async (context) => {
    const show = whenStill(context)
    const episode = context.episode!
    const panel = await loadEpisodePanel(context.chronicle.root, episode.name)
    if (panel.items.length === 0 && !panel.parseError) return context.status(`Nothing asks for attention in ${episode.number ?? episode.name}.`)
    show({ type: "panel", episode: episode.name, items: panel.items, parseError: panel.parseError, view: "open", selected: 0 })
  },
}

export const reviewAction: ChronicleAction = {
  id: "review",
  key: "v",
  label: "review",
  description: "hold a Miadi review in this episode: paste its URL or miadi-review:<uuid>. With MIADI_PERSON_TOKEN, its talking circle opens in your name",
  effect: "write",
  matches: (input) => input === "v",
  available: (context) => Boolean(context.episode && context.mayAnswer) && (context.view === "list" || context.view === "files"),
  run: (context) => {
    const episode = context.episode!
    context.open({
      type: "input",
      title: `Hold a review in ${episode.number ?? episode.name}`,
      hint: "A review URL, its /json form, miadi-review:<uuid> or the uuid. Enter sends, Esc cancels.",
      value: "",
      submit: async (value) => {
        const result = await addReview(context.api!, episode.name, value.trim())
        const title = result.review?.title ? `: ${cleanLine(result.review.title)}` : ""
        const circle = result.ceremony?.state ? ` · talking circle ${cleanLine(result.ceremony.state)}` : ""
        return `Review held in ${episode.number ?? episode.name}${title}${circle}.`
      },
    })
  },
}

export const DEFAULT_ACTIONS: readonly ChronicleAction[] = [followAction, doorsAction, qrAction, proofAction, attentionAction, reviewAction]

/** The first action this key press triggers here, if any. A Ctrl or Meta chord is never one. */
export function actionFor(
  actions: readonly ChronicleAction[],
  input: string,
  key: Key,
  context: ActionContext,
): ChronicleAction | undefined {
  if (key.ctrl || key.meta) return undefined
  return actions.find((action) => action.matches(input, key) && action.available(context))
}
