/**
 * The action registry (D6 of the proposal on jgwill/Miadi#706).
 *
 * Every operation the browser offers is one entry: a key, a label, when it
 * applies, and a function that calls the door that already owns the
 * operation. The key bar is drawn from this list, so an action added here
 * appears on screen with no other change.
 *
 * Reading actions come first. Writes (holding a review, and next steering a
 * tide pane) join the same list through their existing doors and declare
 * `effect: "write"`; they are offered only when the app accepted a token. A
 * person's acts inside a circle (a turn, a witness, the diary, a close) are
 * keys of the ceremony overlay, offered where the app's `can` says the route
 * would take them.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { UnsentNote } from "./resume.js"
import type { PresenceEntry } from "./marks.js"
import type { Key } from "ink"
import type { Destination, EpisodeStatus, TextReference } from "@miadi/inquiry-weave"
import type { VesselHit } from "@miadi/episode-vessel"
import { ApiError, PERSON_TOKEN_ENV, addReview, authorLineage, lineageMessage, type LineageField, type MiadiApi, type Reader } from "./api.js"
import { loadEpisodePanel, type AttentionView, type BoardItem } from "./attention.js"
import { ceremonyHeadline, circleEntries, loadCircles, readCeremony, readCircle, type CeremonyView, type CircleView, type CirclesIndex } from "./circles.js"
import { readInquiries, type InquiryView } from "./inquiries.js"
import { loadHoldings, type Holdings } from "./holdings.js"
import { forgeChange, tendForge, type ForgeState } from "./forge.js"
import type { Mark, ReplyVessel } from "./marks.js"
import { companionPlan, type CompanionAnswer } from "./tide.js"
import { listSessions, orderSessions, ownSession, SESSION_NAME, type TmuxSession } from "./sessions.js"
import { stateDir, thisInstance } from "./resume.js"
import { loadShown, type ShownAnswer, type ShownDraft } from "./shown.js"
import {
  completeWord,
  draftSessionName,
  dropDraft,
  episodeReviews,
  foundationSlugs,
  keepDraft,
  keptDraft,
  loadPeople,
  mctgoLine,
  parkDraft,
  wordAtEnd,
  type DraftCandidate,
  type DraftSources,
} from "./draft.js"
import {
  liveSessionTeams,
  loadTeams,
  planChoices,
  planText,
  sessionExists,
  sessionMinute,
  startNewSession,
  teamById,
  teamChoices,
  withMinute,
  expandHome,
  type TeamChoice,
  type TeamChoices,
} from "./teams.js"
import { episodeDoors, episodeOfReference, phoneDoor, proof, referenceDoors, type Access, type Chronicle, type Doors } from "./data.js"
import type { EpisodeRow } from "./model.js"
import { cleanLine } from "./text.js"

export type View = "list" | "files" | "file" | "hits" | "attention"

export type Overlay =
  | { type: "doors"; doors: Doors; selected: number }
  /** The drafts shown to this reader (`w`), by their relations. */
  | { type: "drafts"; answer?: ShownAnswer; selected: number; error?: string; busy?: boolean }
  /** One of them: its relations as rows, its question and answer. */
  | { type: "draft"; entry: ShownDraft; selected: number; error?: string; busy?: boolean }
  | { type: "qr"; title: string; door: Destination; invert: boolean }
  | { type: "proof"; episode: string; status?: EpisodeStatus; error?: string }
  | { type: "help"; scroll?: number }
  | { type: "panel"; episode: string; items: BoardItem[]; parseError?: string; view: AttentionView; selected: number }
  | { type: "item"; item: BoardItem }
  /** The circles this reader sees, and the ceremonies held in the episode in focus. */
  | { type: "circles"; episode?: string; index?: CirclesIndex; selected: number; error?: string }
  /** One circle: its members and the ceremonies it held. `episode` is the one a new ceremony binds to. */
  | { type: "circle"; id: string; episode?: string; view?: CircleView; selected: number; error?: string }
  /** This machine's tmux sessions; `episode` is the one in focus, whose sessions come first. */
  | { type: "sessions"; episode?: string; sessions?: TmuxSession[]; own?: string; selected: number; error?: string }
  /** A new session: the teams to start it on, the first of three steps (the form and the plan follow). */
  | { type: "teams"; choices: TeamChoices; live: LiveOnTeam[]; selected: number; error?: string }
  /** An episode's inquiries and, for a writer, the shelf to weave an artefact in from. */
  | { type: "inquiries"; episode: string; label: string; view?: InquiryView; query: string; selected: number; error?: string }
  /** An agent's last reply fetched from a session's pane, its blocks and the marks on them. */
  | {
      type: "marks"
      session: string
      pane: string
      vessel?: ReplyVessel
      marks?: Mark[]
      selected: number
      scroll?: number
      error?: string
      /** The note being written on the selected block, beside it, before it is sent. */
      note?: { value: string; busy?: boolean; error?: string }
      /** Unsent notes on this reply, from every miadi-chronicle on this host (src/resume.ts). */
      pending?: UnsentNote[]
      /** Another reply of this session that holds unsent notes, which `o` opens. */
      other?: { doc: string; count: number }
      /** Who the app says is present on this pane's reply: people in the cockpit, other terminals. */
      presence?: PresenceEntry[]
    }
  /** What an episode holds beside its text: notebooks, prototypes, traces and prompts, RISE specs, screenwalks. */
  | { type: "holdings"; episode: string; label: string; holdings?: Holdings; selected: number; error?: string }
  /**
   * An episode's companion seat: tide's plan, shown before anything runs. `archive`
   * is the person's word; `ran` is the answer once the plan was carried out.
   */
  | { type: "companion"; episode: string; label: string; archive: boolean; answer?: CompanionAnswer; ran?: CompanionAnswer; busy?: "plan" | "run"; error?: string }
  /** What an act would do, read before it is done: `y` does it, Esc does not. */
  | {
      type: "confirm"
      title: string
      lines: Array<{ text: string; tone?: "warn" | "meta" }>
      /** The word on the `y` key; absent when there is nothing to do. */
      yes?: string
      busy?: boolean
      error?: string
      run?: () => Promise<string>
      after?: () => void | Promise<void>
      /**
       * A choice the act carries, switched by its key before `y` (a delivery's
       * Enter after the paste): switching rewrites the title, lines, word and act.
       */
      choice?: { key: string; label: string; on: boolean; describe: (on: boolean) => { title: string; lines: Array<{ text: string; tone?: "warn" | "meta" }>; yes: string; run: () => Promise<string> } }
    }
  /** One ceremony: its turns or its diary. `selected` -1 follows the newest turn. */
  | { type: "ceremony"; id: string; view?: CeremonyView; tab: "turns" | "diary"; selected: number; scroll: number; error?: string }
  | {
      type: "input"
      title: string
      hint?: string
      value: string
      busy?: boolean
      error?: string
      /** Values picked beside the text (a direction, a diary phase): ↑↓ change one, Tab moves between them. */
      choices?: InputChoice[]
      focus?: number
      /** Enter may send nothing (a close with no learning). */
      allowEmpty?: boolean
      /** Tab completes the word being written (the drafting space): the word and what it may become. */
      complete?: (value: string) => { word: string; candidates: DraftCandidate[] }
      /** The candidates on screen, the one chosen, and the word they replace. */
      completion?: { word: string; candidates: DraftCandidate[]; selected: number }
      /** Called with the words after each change, so they are kept on this host. */
      keep?: (value: string) => void
      /** The status line once Esc closes it with words kept. */
      kept?: (value: string) => string | undefined
      /** What Enter does, said at the foot instead of "Enter sends". */
      enter?: string
      /**
       * Sends the value and the picked choices; resolves to the line the status
       * bar shows, or to the next input of a two-part form.
       */
      submit: (value: string, picked: string[]) => Promise<string | { next: Overlay }>
      /** Runs once it has been sent and this input closed (a refresh, say). */
      after?: () => void | Promise<void>
    }

/** A live tmux session as the teams window counts it. */
export interface LiveOnTeam {
  session: string
  team: { id: string }
  cwd: string | null
}

export interface InputChoice {
  label: string
  values: readonly string[]
  /** What each value reads as, when not the value itself. */
  shown?: readonly string[]
  index: number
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
  /** The episode door would take a lineage edge from this reader. */
  mayMint?: boolean
  /** The episode a lineage edge starts from, once `L` marked it. */
  relateFrom?: string
  setRelateFrom?: (name: string | undefined) => void
  /** Read the chronicle again (after a write landed in it). */
  reload?: () => Promise<void>
  /** The fire in the forge, as the app last answered. */
  forge?: ForgeState | null
  /** Ask the app again whether the fire is lit. */
  refreshForge?: () => Promise<void>
  /** The Drafts window was opened: what changed is seen, the header's count starts again. */
  seenShown?: () => void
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

/** Where an overlay can be opened and filled in: the browser, or an action's context. */
export interface OverlayHost {
  open: (overlay: Overlay) => number
  replace: (id: number, overlay: Overlay) => boolean
}

const seatError = (kind: string, error: unknown): string => {
  if (!(error instanceof ApiError)) return (error as Error).message
  if (error.status === 404) return `The wheel holds no such ${kind}.`
  if (error.status === 401) return "The app refused the token."
  if (error.status === 403) return `Your seat does not open this ${kind}.`
  return error.message
}

/** Enter a ceremony: its turns, newest last, as its page shows them to this reader. */
export function enterCeremony(host: OverlayHost, api: MiadiApi, id: string): number {
  const overlay: Overlay = { type: "ceremony", id, tab: "turns", selected: -1, scroll: 0 }
  const handle = host.open(overlay)
  readCeremony(api, id).then(
    (view) => host.replace(handle, { ...overlay, id: view.id, view }),
    (error) => host.replace(handle, { ...overlay, error: seatError("ceremony", error) }),
  )
  return handle
}

/** Enter a circle: who sits in it and what it held. A ceremony opened there binds to `episode`. */
export function enterCircle(host: OverlayHost, api: MiadiApi, id: string, episode?: string): number {
  const overlay: Overlay = { type: "circle", id, episode, selected: 0 }
  const handle = host.open(overlay)
  readCircle(api, id).then(
    (view) => host.replace(handle, { ...overlay, view }),
    (error) => host.replace(handle, { ...overlay, error: seatError("circle", error) }),
  )
  return handle
}

/** The first row of the circles overlay that is not a heading. */
export function firstEntry(index: CirclesIndex): number {
  return Math.max(0, circleEntries(index).findIndex((entry) => entry.kind !== "heading"))
}

/** A circle is a person's: without their token the browser says what to set. */
function personal(context: ActionContext): MiadiApi | null {
  if (!context.api?.asPerson) {
    context.status(`Talking circles are a person's: set ${PERSON_TOKEN_ENV}, in the environment or the --env file.`)
    return null
  }
  if (context.api.accepted === false) {
    context.status("The app refused the token.")
    return null
  }
  return context.api
}

export const followAction: ChronicleAction = {
  id: "follow",
  key: "Enter",
  label: "follow",
  description: "follow the selected reference: an episode opens; a foundation, notebook, prototype, trace or RISE spec shows its doors; a ceremony or circle opens as your seat allows (MIADI_PERSON_TOKEN), else its pages",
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
    const wheel = ref.kind === "ceremony" || ref.kind === "circle"
    if (wheel && context.api?.asPerson && context.api.accepted !== false) {
      // A ceremony or circle opens as its page does, to the seat the person holds.
      const id = ref.uri.replace(/^miadi-(ceremony|circle):(\/\/)?/i, "")
      if (ref.kind === "ceremony") enterCeremony(context, context.api, id)
      else enterCircle(context, context.api, id, context.episode?.name)
      return
    }
    const show = whenStill(context)
    const doors = await referenceDoors(context.chronicle, ref, context.rows)
    if (wheel && context.api?.signed) context.status(`A ${ref.kind} opens as your seat allows: set ${PERSON_TOKEN_ENV}.`)
    show({ type: "doors", doors, selected: 0 })
  },
}

export const circlesAction: ChronicleAction = {
  id: "circles",
  key: "c",
  label: "circles",
  description: "your talking circles, and the ceremonies held in the episode in focus: read the turns and the diary, speak, witness, close, open a ceremony (MIADI_PERSON_TOKEN)",
  effect: "read",
  matches: (input) => input === "c",
  available: (context) => Boolean(context.api),
  run: async (context) => {
    const api = personal(context)
    if (!api) return
    const episode = context.episode?.name
    const id = context.open({ type: "circles", episode, selected: 0 })
    try {
      const index = await loadCircles(api, episode)
      context.replace(id, { type: "circles", episode, index, selected: firstEntry(index) })
    } catch (error) {
      context.replace(id, { type: "circles", episode, selected: 0, error: seatError("circle", error) })
    }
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

const LINEAGE_FIELDS: readonly LineageField[] = ["relates_to", "continues_from"]
const FIELD_WORDS: Record<LineageField, string> = { relates_to: "relates to", continues_from: "continues from" }

export const lineageAction: ChronicleAction = {
  id: "lineage",
  key: "L",
  label: "relate",
  description:
    "relate this episode to another, as the room's lineage form does: L marks it, move to the other episode, L again, then say why. The door writes episode.yaml, the wheel edge, and lands the commit",
  effect: "write",
  matches: (input) => input === "L",
  available: (context) => Boolean(context.episode && context.mayMint) && (context.view === "list" || context.view === "files" || context.view === "hits"),
  run: (context) => {
    const here = context.episode!
    const label = (row: EpisodeRow | undefined, name: string) => (row?.number !== undefined ? `ep ${row.number}` : name)
    const from = context.relateFrom
    if (!from || from === here.name) {
      if (from === here.name) {
        context.setRelateFrom?.(undefined)
        return context.status("No longer relating.")
      }
      context.setRelateFrom?.(here.name)
      return context.status(`Relating ${label(here, here.name)}: move to the other episode and press L. Esc forgets it.`)
    }
    const fromRow = context.rows.find((row) => row.name === from)
    const a = label(fromRow, from)
    const b = label(here, here.name)
    const send = async (field: LineageField, relation: string, reverse?: string) => {
      const result = await authorLineage(context.api!, from, { field, to: here.name, relation, ...(reverse !== undefined ? { reverse } : {}) })
      context.setRelateFrom?.(undefined)
      return lineageMessage(result, b, reverse !== undefined).message
    }
    context.open({
      type: "input",
      title: `${a} → ${b}`,
      hint: `Why ${a} relates to ${here.title}, in a sentence. "continues from": ${a} picks up where ${b} left off.`,
      value: "",
      choices: [
        { label: "relation", values: LINEAGE_FIELDS, shown: LINEAGE_FIELDS.map((field) => FIELD_WORDS[field]), index: 0 },
        { label: "both ways", values: ["no", "yes"], index: 0 },
      ],
      submit: async (relation, [field, both]) => {
        if (both !== "yes") return send(field as LineageField, relation.trim())
        return {
          next: {
            type: "input",
            title: `${b} → ${a} (the way back)`,
            hint: `Why ${b} relates back to ${a}.`,
            value: "",
            submit: async (reverse) => send(field as LineageField, relation.trim(), reverse.trim()),
            after: () => context.reload?.(),
          },
        }
      },
      after: () => context.reload?.(),
    })
  },
}

const episodeLabel = (row: EpisodeRow) => (row.number !== undefined ? `ep ${row.number}` : row.name)

export const inquiriesAction: ChronicleAction = {
  id: "inquiries",
  key: "i",
  label: "inquiries",
  description: "the inquiries woven into this episode and, when you may write, the shelf: weave an artefact in, a dry run first",
  effect: "read",
  matches: (input) => input === "i",
  available: (context) => Boolean(context.episode && context.api) && (context.view === "list" || context.view === "files" || context.view === "hits"),
  run: async (context) => {
    const episode = context.episode!
    const overlay: Overlay = { type: "inquiries", episode: episode.name, label: episodeLabel(episode), query: "", selected: 0 }
    const id = context.open(overlay)
    try {
      context.replace(id, { ...overlay, view: await readInquiries(context.api!, episode.name) })
    } catch (error) {
      context.replace(id, { ...overlay, error: (error as Error).message })
    }
  },
}

export const holdingsAction: ChronicleAction = {
  id: "holdings",
  key: "H",
  label: "holds",
  description: "what the episode holds beside its text: Deep Diver notebooks, prototypes, traces and prompts, RISE specs, screenwalks; Enter shows each one's doors",
  effect: "read",
  matches: (input) => input === "H",
  available: (context) => Boolean(context.episode && context.api) && (context.view === "list" || context.view === "files" || context.view === "hits"),
  run: async (context) => {
    const episode = context.episode!
    const overlay: Overlay = { type: "holdings", episode: episode.name, label: episodeLabel(episode), selected: 0 }
    const id = context.open(overlay)
    try {
      context.replace(id, { ...overlay, holdings: await loadHoldings(context.api!, episode.name) })
    } catch (error) {
      context.replace(id, { ...overlay, error: (error as Error).message })
    }
  },
}

export const companionAction: ChronicleAction = {
  id: "companion",
  key: "t",
  label: "companion",
  description: "open this episode's companion seat (Mia) through tide: the plan first; y runs it, only for a plan that acts; A asks again archiving the running session",
  effect: "write",
  matches: (input) => input === "t",
  available: (context) => Boolean(context.episode && context.api?.mayWrite) && (context.view === "list" || context.view === "files" || context.view === "hits"),
  run: async (context) => {
    const episode = context.episode!
    // tide takes the episode's number, or its folder when it has none.
    const ref = episode.number !== undefined ? String(episode.number) : episode.name
    const overlay: Overlay = { type: "companion", episode: ref, label: episodeLabel(episode), archive: false, busy: "plan" }
    const id = context.open(overlay)
    try {
      context.replace(id, { ...overlay, busy: undefined, answer: await companionPlan(context.api!, ref) })
    } catch (error) {
      context.replace(id, { ...overlay, busy: undefined, error: (error as Error).message })
    }
  },
}

export const sessionsAction: ChronicleAction = {
  id: "sessions",
  key: "T",
  label: "sessions",
  description:
    "this machine's tmux sessions, the episode's first. Inside tmux, Enter opens one in a split beside the chronicle (F focuses it, X closes the split, the session goes on); outside, Enter hands the terminal to it until you detach",
  effect: "read",
  matches: (input) => input === "T",
  available: (context) => context.view !== "file" || Boolean(context.episode),
  run: async (context) => {
    const episode = context.episode?.name
    const id = context.open({ type: "sessions", episode, selected: 0 })
    const [sessions, own] = await Promise.all([listSessions(), ownSession()])
    if (sessions.length === 0) return void context.replace(id, { type: "sessions", episode, sessions, own, selected: 0, error: "No tmux server answers on this machine." })
    context.replace(id, { type: "sessions", episode, sessions, own, selected: 0 })
  },
}

const ANOTHER_FOLDER = "another folder…"
const SHELL_ALONE = "a shell alone"

/** The folders a session on `team` may start in: this one, the team's, and those its live sessions work in. */
export function teamFolders(team: TeamChoice, live: readonly LiveOnTeam[], here: string = process.cwd()): string[] {
  return [...new Set([here, ...team.folders, ...live.filter((l) => l.team.id === team.id && l.cwd).map((l) => l.cwd!)])]
}

/** The sessions window, with the session that just started selected: Enter opens it. */
async function showSession(context: ActionContext, name: string): Promise<void> {
  const episode = context.episode?.name
  const [sessions, own] = await Promise.all([listSessions(), ownSession()])
  const selected = Math.max(0, orderSessions(sessions, context.rows, context.chronicle.root, episode, own).findIndex((row) => row.session.name === name))
  context.open({ type: "sessions", episode, sessions, own, selected })
}

/** The last step: what will happen, read before it does. `y` starts it, Esc does not. */
function newSessionPlan(context: ActionContext, team: TeamChoice, session: string, cwd: string, launch: string | null, remote: boolean, primer: string | null): Overlay {
  const { plan } = planChoices(loadTeams(), { team: team.id, session, cwd: expandHome(cwd), launch, remote: launch !== null && remote, primer, draft: false })
  const label = team.name ? `${team.id} · ${team.name}` : team.id
  const bypass = teamChoices().launches.find((l) => l.launch === launch)?.bypass ?? false
  return {
    type: "confirm",
    title: `Start ${session} on ${label}?`,
    lines: [
      { text: `In ${plan.cwd}` },
      { text: plan.agent ? `Agent: ${plan.launch}` : "A shell alone, no agent." },
      ...(bypass ? [{ text: "It runs with permissions bypassed: the agent acts without asking.", tone: "warn" as const }] : []),
      ...(launch !== null && remote ? [{ text: "Remote Control is on: the Claude app on a phone can take it." }] : []),
      ...(primer !== null ? [{ text: `First prompt, pasted once the agent is ready: ${cleanLine(primer)}` }] : []),
      ...planText(plan).split("\n").map((text) => ({ text, tone: "meta" as const })),
    ],
    yes: "start it",
    run: async () => {
      await startNewSession(plan, primer)
      return `${session} is on ${label}. Enter on it opens it.`
    },
    after: () => showSession(context, session),
  }
}

/** The second step: the session's name, with its folder, agent and Remote Control beside it. */
export function newSessionForm(context: ActionContext, team: TeamChoice, choices: TeamChoices, live: readonly LiveOnTeam[], now: Date = new Date()): Overlay {
  const minute = sessionMinute(now)
  const label = team.name ? `${team.id} · ${team.name}` : team.id
  const next = async (session: string, cwd: string, launch: string | null, remote: boolean): Promise<{ next: Overlay }> => {
    // Said here, on the form, before the first prompt is typed: the name, the folder and the name's use.
    planChoices(loadTeams(), { team: team.id, session, cwd: expandHome(cwd), launch, remote: launch !== null && remote, draft: false })
    if (await sessionExists(session)) throw new Error(`tmux session ${session} already exists`)
    if (launch === null) return { next: newSessionPlan(context, team, session, cwd, null, false, null) }
    return {
      next: {
        type: "input",
        title: `First prompt for ${session}`,
        hint: "Pasted once the agent is ready. Enter with nothing leaves it waiting for you.",
        value: "",
        allowEmpty: true,
        submit: async (value) => ({ next: newSessionPlan(context, team, session, cwd, launch, remote, value.trim() ? value : null) }),
      },
    }
  }
  return {
    type: "input",
    title: `New session on ${label}`,
    hint: `Its name; -${minute} ends it. Tab goes to the folder, the agent and Remote Control, ↑↓ change them.`,
    value: `${team.id.toLowerCase()}-`,
    choices: [
      { label: "folder", values: [...teamFolders(team, live), ANOTHER_FOLDER], index: 0 },
      { label: "agent", values: [...choices.launches.map((l) => l.launch), SHELL_ALONE], index: 0 },
      { label: "Remote Control", values: ["on", "off"], index: 0 },
    ],
    submit: async (value, picked) => {
      const session = withMinute(value, minute)
      const [folder, agent, remote] = picked as [string, string, string]
      const launch = agent === SHELL_ALONE ? null : agent
      if (folder !== ANOTHER_FOLDER) return next(session, folder, launch, remote === "on")
      return {
        next: {
          type: "input",
          title: `The folder ${session} works in`,
          value: "",
          submit: (typed) => next(session, typed.trim(), launch, remote === "on"),
        },
      }
    },
  }
}

/** The first step: the teams, or the form at once for a team that was named. */
export async function openNewSession(context: ActionContext, named?: string): Promise<void> {
  const catalog = loadTeams()
  const choices = teamChoices(process.env, catalog)
  const live = await liveSessionTeams(catalog)
  const team = named ? teamById(choices.teams, named) : undefined
  if (team) return void context.open(newSessionForm(context, team, choices, live))
  const error = choices.error
    ? `No teams list (${choices.error}${choices.file ? `: ${choices.file}` : ""}). Name it with MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT.`
    : named
      ? `No team ${named}. Choose one here.`
      : undefined
  context.open({ type: "teams", choices, live, selected: 0, error })
}

// A read of the kit's list and an act on this machine's tmux, with no door of the app in it: no
// token could admit or refuse it, and a "write" is offered only to a token the app accepted.
export const newSessionAction: ChronicleAction = {
  id: "new-session",
  key: "N",
  label: "new session",
  description: "start a tmux session on a team, with its agent: choose the team, then its name, folder, agent, Remote Control and first prompt; the plan is shown first, y starts it",
  effect: "read",
  matches: (input) => input === "N",
  available: (context) => context.view !== "file" || Boolean(context.episode),
  run: (context) => openNewSession(context),
}

/** Where a drafting space keeps its words: this browser's state directory and its instance. */
interface DraftKeep {
  dir: string
  instance: string
}

/** How an episode is named in an address: its number, else its folder. */
const episodeRef = (episode: EpisodeRow) => (episode.number !== undefined ? String(episode.number) : episode.name)

/** The reviews the episode holds, read from its manifest on this host. */
function reviewsOf(root: string, name: string): DraftSources["reviews"] {
  try {
    return episodeReviews(fs.readFileSync(path.join(root, name, "episode.yaml"), "utf8"))
  } catch {
    return []
  }
}

/** What completion reads: what is on this host at once, what the app answers as it arrives. */
export function draftSources(context: ActionContext, episode: EpisodeRow): DraftSources {
  const sources: DraftSources = {
    episodes: context.rows,
    cwd: process.cwd(),
    foundations: foundationSlugs(),
    reviews: reviewsOf(context.chronicle.root, episode.name),
  }
  const account = os.userInfo().username
  const host = os.hostname().split(".")[0] ?? os.hostname()
  void listSessions().then((sessions) => {
    sources.tmux = { account, host, sessions: sessions.map((session) => session.name) }
  })
  const api = context.api
  if (api?.signed) {
    void loadPeople(api).then(
      (people) => void (sources.people = people),
      () => undefined,
    )
    void loadCircles(api, episode.name).then(
      (index) => {
        sources.circles = index.circles.map((circle) => ({ id: circle.id, label: circle.name }))
        sources.ceremonies = index.held.map((held) => ({ id: held.ceremony.id, label: ceremonyHeadline(held.ceremony) }))
      },
      () => undefined,
    )
  }
  return sources
}

/** The last step: the line, where it is typed, and what tide does with it. `y` types it, Esc does not. */
function draftPlan(context: ActionContext, episode: EpisodeRow, text: string, team: string, session: string, minute: string, keep: DraftKeep): Overlay {
  const ref = episodeRef(episode)
  const cwd = process.cwd()
  const line = mctgoLine(team, session, text)
  let typedIn = draftSessionName(minute)
  return {
    type: "confirm",
    title: `Type the draft for ${ref} into a session of its own?`,
    lines: [
      { text: `A tmux session ${draftSessionName(minute)} opens in ${cwd}, with the agent's id chosen now. The line is typed at its prompt and not sent: Enter there starts ${session} on ${team}.` },
      { text: "tide keeps it from there, as every draft: its versions, ready and judge, and a reboot types it back.", tone: "meta" },
      { text: line, tone: "meta" },
    ],
    yes: "type it",
    run: async () => {
      // The minute of the form may be taken by now (another draft): the minute it is typed in names it then.
      const minuteNow = (await sessionExists(draftSessionName(minute))) ? sessionMinute() : minute
      const parked = await parkDraft({ team, session, text, cwd, minute: minuteNow })
      typedIn = parked.session
      dropDraft(keep.dir, episode.name, keep.instance)
      return `${parked.session} holds the draft for ${ref}, typed and not sent. Enter on it opens it; Enter there starts ${session}.`
    },
    after: () => showSession(context, typedIn),
  }
}

/** The second step: the team and the session's name the line will start. */
function draftWhere(context: ActionContext, episode: EpisodeRow, text: string, keep: DraftKeep, now: Date): Overlay {
  const teams = teamChoices(process.env, loadTeams()).teams
  if (!teams.length) throw new Error("No teams list on this host (MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT), so the line has no team. Your words stay here.")
  const minute = sessionMinute(now)
  const ref = episodeRef(episode)
  return {
    type: "input",
    title: `The session the draft for ${ref} will start`,
    hint: `Its name, after the team's prefix; -${minute} ends it. ↑↓ change the team.`,
    value: "",
    choices: [{ label: "team", values: teams.map((team) => team.id), shown: teams.map((team) => (team.name ? `${team.id} · ${team.name}` : team.id)), index: 0 }],
    submit: async (typed, picked) => {
      const team = picked[0]!
      const prefix = `${team.toLowerCase()}-`
      const topic = typed.trim().replace(/\s+/g, "-")
      const session = withMinute(topic.toLowerCase().startsWith(prefix) ? topic : `${prefix}${topic}`, minute)
      if (!SESSION_NAME.test(session)) throw new Error(`${session} is not a name tmux takes: letters, digits and . _ : @ + - only.`)
      if (await sessionExists(session)) throw new Error(`tmux session ${session} already exists`)
      return { next: draftPlan(context, episode, text, team, session, minute, keep) }
    },
  }
}

/** The drafting space for an episode: the words, Tab to complete, Enter to choose where they go. */
export function draftSpace(context: ActionContext, episode: EpisodeRow, sources: DraftSources, keep: DraftKeep, now: Date = new Date()): Overlay {
  const ref = episodeRef(episode)
  return {
    type: "input",
    title: `Draft for ${ref} · ${episode.title}`,
    hint: "Tab completes a path, a Miadi address (miadi-…) or a person (@). Enter chooses the team and the session it starts. Esc keeps the words here.",
    value: keptDraft(keep.dir, episode.name, keep.instance) ?? `miadi-chronicle://${ref} `,
    complete: (value) => {
      const word = wordAtEnd(value)
      return { word, candidates: completeWord(word, sources) }
    },
    keep: (value) => {
      try {
        keepDraft(keep.dir, episode.name, keep.instance, value)
      } catch {
        // A state directory that cannot be written loses nothing on screen.
      }
    },
    kept: (value) => (value.trim() ? `Kept: your draft for ${ref} waits on this host, typed nowhere. W on ${ref} opens it again.` : undefined),
    enter: "Enter: where it goes",
    submit: async (text) => ({ next: draftWhere(context, episode, text, keep, now) }),
  }
}

// A local act: the words stay on this host and the line goes to this machine's tmux, not sent.
// The app is only read, for the people and the circles a draft may name.
export const draftAction: ChronicleAction = {
  id: "draft",
  key: "W",
  label: "draft",
  description:
    "draft a session for the episode in focus: Tab completes a path, a Miadi address (miadi-…) or a person (@); Enter chooses the team and the name; y types the line into a mctgo session of its own, not sent, and tide keeps it",
  effect: "read",
  matches: (input) => input === "W",
  available: (context) => Boolean(context.episode),
  run: async (context) => {
    const episode = context.episode!
    const keep = { dir: stateDir(), instance: (await thisInstance()).key }
    context.open(draftSpace(context, episode, draftSources(context, episode), keep))
  },
}

/** The drafts shown to this reader, read again into the window `id` while it is still on top. */
export async function refreshShown(context: Pick<ActionContext, "api" | "replace">, id: number, selected = 0): Promise<void> {
  try {
    const answer = await loadShown(context.api!)
    context.replace(id, { type: "drafts", answer, selected: Math.min(selected, Math.max(0, answer.drafts.length - 1)) })
  } catch (error) {
    context.replace(id, { type: "drafts", selected: 0, error: error instanceof ApiError && error.status === 401 ? "Drafts are shown to a signed-in person: set MIADI_PERSON_TOKEN (or --env) with --url." : (error as Error).message })
  }
}

// A read of what was shown to this person: the app answers relations, never a draft's words.
export const shownAction: ChronicleAction = {
  id: "drafts-shown",
  key: "w",
  label: "drafts shown",
  description:
    "the drafts shown to you, by their relations (never their words), asked again every 30 s and counted in the header: ⏎ a draft's relations and their doors, i asks what it implies",
  effect: "read",
  matches: (input) => input === "w",
  available: (context) => Boolean(context.api?.signed),
  run: async (context) => {
    context.seenShown?.()
    const id = context.open({ type: "drafts", selected: 0 })
    await refreshShown(context, id)
  },
}

export const forgeAction: ChronicleAction = {
  id: "forge",
  key: "B",
  label: "fire",
  description: "light or bank the fire in the forge (tend_fire): banked, STC events stop steering stcbot and a steer is held for its seat; what changes is shown first, y does it",
  effect: "write",
  matches: (input) => input === "B",
  available: (context) => Boolean(context.forge?.mayTend && context.api),
  run: (context) => {
    const litNow = context.forge!.lit
    context.open({
      type: "confirm",
      title: litNow ? "Bank the fire in the forge?" : "Light the fire in the forge?",
      lines: forgeChange(litNow).map((text, index) => ({ text, tone: index === 0 ? "meta" : undefined })),
      yes: litNow ? "bank it" : "light it",
      run: async () => ((await tendForge(context.api!, !litNow)) ? "The fire is lit." : "The fire is banked."),
      after: () => context.refreshForge?.(),
    })
  },
}

export const DEFAULT_ACTIONS: readonly ChronicleAction[] = [
  followAction,
  doorsAction,
  qrAction,
  proofAction,
  attentionAction,
  circlesAction,
  inquiriesAction,
  holdingsAction,
  reviewAction,
  lineageAction,
  companionAction,
  sessionsAction,
  newSessionAction,
  draftAction,
  shownAction,
  forgeAction,
]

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
