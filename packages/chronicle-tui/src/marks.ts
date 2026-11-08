/**
 * Marks on an agent's reply, and delivering them, from the terminal
 * (Episode 120's marks spec, `branches/marks/spec-terminal-marks.md`: MP1,
 * MP4, MP7, with SC2 and SC3).
 *
 * The routes are the app's (`/api/tide/annotate/*`), behind its gate
 * (`lib/tide-annotate-access.ts`):
 *
 * - `POST /resolve {pane}` fetches the agent's last reply into a vessel bound
 *   to the pane, as blocks (`tide_annotate`).
 * - `GET /marks?doc=` and `POST /mark {doc, block, text}` read and add marks
 *   (`tide_annotate`).
 * - `GET /export?doc=` reads the review a delivery would paste, and nothing
 *   else (`tide_annotate`).
 * - `POST /deliver {pane, doc, submit: false}` pastes it into the agent's
 *   prompt without pressing Enter (`tide_deliver`).
 *
 * Every call goes with the person's token alone (`postAsPerson`), so each mark
 * and each delivery is signed by the person: the writer token is never used
 * here, since the writer path records an author the app did not verify.
 *
 * Pressing Enter after the paste is a separate permission (`tide_submit`):
 * the same route presses it on `submit: true` and refuses that to a person
 * who does not hold it. A reader who holds it has Enter pressed by default,
 * as in the cockpit, unless `MIADI_CHRONICLE_SUBMIT_ON_DELIVER` is `off`
 * (`submitOnDeliver`); each delivery can switch it before it is made.
 *
 * The routes act on the tmux of the app's machine, and a pane id (`%6`) names a
 * pane on one machine only (SC2). So marks are offered only when the app is on
 * this machine, reached over loopback, where the browser's sessions are the
 * app's.
 */

import { cleanLine, clean } from "./text.js"
import { ApiError, type MiadiApi } from "./api.js"

export const MARK_PERMISSIONS = { annotate: "tide_annotate", deliver: "tide_deliver", submit: "tide_submit" } as const

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]", "::1"])

/** The app runs on this machine, so a pane id the browser sees is one the app can act on. */
export function sameMachine(api: MiadiApi | null | undefined): boolean {
  if (!api) return false
  try {
    return LOOPBACK.has(new URL(api.base).hostname)
  } catch {
    return false
  }
}

export interface ReplyBlock {
  index: number
  kind: string
  text: string
}

/** A reply fetched from a pane into a vessel. `doc` is the vessel's handle, sent back with every mark and delivery. */
export interface ReplyVessel {
  doc: string
  pane: string
  blocks: ReplyBlock[]
  fetchedAt?: string
  /** The coding agent the reply came from (claude, codex, …). */
  agent?: string
}

export interface Mark {
  id: string
  /** Native anchor block index, supplied by Tide; quotes can repeat or render differently. */
  block?: number
  author?: string
  /** signed, asserted or typed: how the app knew the author. */
  basis?: string
  text: string
  /** The words it is anchored on. */
  quote: string
  at?: string
}

export async function fetchReply(api: MiadiApi, pane: string): Promise<ReplyVessel> {
  const answer = await api.postAsPerson<{
    id?: string
    doc?: string
    target?: string
    blocks?: Array<{ index: number; kind?: string; text?: string }>
    source?: { fetched_at?: string; host?: string | null }
  }>("/api/tide/annotate/resolve", { pane })
  const doc = answer.doc ?? answer.id
  if (!doc) throw new ApiError("The app fetched no reply from that pane.", 502)
  return {
    doc,
    pane: answer.target ?? pane,
    blocks: (answer.blocks ?? []).map((block) => ({ index: block.index, kind: cleanLine(block.kind ?? "text"), text: clean(block.text ?? "") })),
    ...(answer.source?.fetched_at ? { fetchedAt: answer.source.fetched_at } : {}),
    ...(answer.source?.host ? { agent: cleanLine(answer.source.host) } : {}),
  }
}

export async function readMarks(api: MiadiApi, doc: string): Promise<Mark[]> {
  const answer = await api.get<{ marks?: Array<{ id: string; block?: number | null; author_name?: string | null; author?: string | null; author_basis?: string | null; text?: string; quote?: string; created_at?: string | null }> }>(
    `/api/tide/annotate/marks?doc=${encodeURIComponent(doc)}`,
  )
  return (answer.marks ?? []).map((mark) => ({
    id: mark.id,
    ...(Number.isInteger(mark.block) && mark.block! >= 0 ? { block: mark.block! } : {}),
    ...(mark.author_name || mark.author ? { author: cleanLine(mark.author_name ?? mark.author ?? "") } : {}),
    ...(mark.author_basis ? { basis: cleanLine(mark.author_basis) } : {}),
    text: clean(mark.text ?? ""),
    quote: clean(mark.quote ?? ""),
    ...(mark.created_at ? { at: mark.created_at } : {}),
  }))
}

/** Mark one block, signed by the person. Answers the marks the reply carries now. */
export async function addMark(api: MiadiApi, doc: string, block: number, text: string): Promise<{ count: number; author?: string; basis?: string }> {
  const answer = await api.postAsPerson<{ count?: number; author?: { name?: string }; basis?: string }>("/api/tide/annotate/mark", { doc, block, text })
  return { count: answer.count ?? 0, ...(answer.author?.name ? { author: cleanLine(answer.author.name) } : {}), ...(answer.basis ? { basis: answer.basis } : {}) }
}

/**
 * The review a delivery would paste, read only (SC3). An app without the
 * export route answers 404, and the browser then offers no delivery: it never
 * delivers what it could not show first.
 */
export async function previewDelivery(api: MiadiApi, doc: string): Promise<{ review: string; count: number }> {
  const answer = await api.get<{ review?: string; count?: number }>(`/api/tide/annotate/export?doc=${encodeURIComponent(doc)}`)
  return { review: clean(answer.review ?? ""), count: answer.count ?? 0 }
}

export interface Delivery {
  delivered: boolean
  submitted: boolean
  /** Why the pane guard held it (COMPOSING, BUSY, …): the marks are kept, nothing was pasted. */
  held?: string
  count: number
}

/**
 * Who is writing a note on which block of a pane's reply, for the people and
 * the factory looking at that pane (the cockpit, other readers): never the
 * words, only that a note is being written, kept unsent, or left, and how
 * long it is. `where` is the browser's place (its tmux pane address).
 */
export interface PresenceUpdate {
  pane: string
  doc: string
  block: number
  state: "writing" | "kept" | "left"
  chars: number
  where: string
}

/**
 * Tell the app, as the person (`tide_annotate`). Presence never stands in the
 * way of a mark: an app without the route (404) or any failure answers false.
 */
export async function postPresence(api: MiadiApi, update: PresenceUpdate): Promise<boolean> {
  try {
    await api.postAsPerson("/api/tide/annotate/presence", { ...update, client: "terminal" })
    return true
  } catch {
    return false
  }
}

/** One person present on a pane's reply, as the app answers (who, from where, on which block). */
export interface PresenceEntry {
  person_id: string
  person_name: string
  client: "terminal" | "web"
  where: string
  doc: string
  block: number
  state: "writing" | "kept"
  chars: number
}

/** Who is present on a pane's reply; an app without the route, or any failure, answers nobody. */
export async function readPresence(api: MiadiApi, pane: string): Promise<PresenceEntry[]> {
  try {
    const answer = await api.get<{ presence?: PresenceEntry[] }>(`/api/tide/annotate/presence?pane=${encodeURIComponent(pane)}`)
    return (answer.presence ?? []).map((entry) => ({ ...entry, person_name: cleanLine(entry.person_name ?? ""), where: cleanLine(entry.where ?? "") }))
  } catch {
    return []
  }
}

/** "writing in the cockpit", "kept a note, not sent, in the terminal annotating-t2:0.0". */
export function presenceLabel(entry: Pick<PresenceEntry, "state" | "client" | "where">): string {
  const where = entry.client === "terminal" ? `in the terminal ${entry.where}` : `in ${entry.where}`
  return `${entry.state === "writing" ? "writing" : "kept a note, not sent,"} ${where}`
}

/** A reaction is a mark whose words are exactly 👍 or 👎, as the cockpit's buttons make it. */
export const REACTIONS = { up: "👍", down: "👎" } as const
export function reactionOf(mark: Pick<Mark, "text">): keyof typeof REACTIONS | null {
  const text = mark.text.trim()
  return text === REACTIONS.up ? "up" : text === REACTIONS.down ? "down" : null
}

/** The setting that decides whether a delivery presses Enter after the paste, for a reader who may. */
export const SUBMIT_ON_DELIVER_ENV = "MIADI_CHRONICLE_SUBMIT_ON_DELIVER"

/** Enter after the paste by default: on unless the setting says off (`off`, `0`, `false`, `no`). */
export function submitOnDeliver(env: NodeJS.ProcessEnv = process.env): boolean {
  return !/^\s*(off|0|false|no)\s*$/i.test(env[SUBMIT_ON_DELIVER_ENV] ?? "")
}

/** Paste the review into the agent's prompt, and press Enter after it on `submit` (`tide_submit`). */
export async function deliverMarks(api: MiadiApi, pane: string, doc: string, submit = false): Promise<Delivery> {
  const answer = await api.postAsPerson<{ delivered?: boolean; submitted?: boolean; held?: string | null; count?: number }>("/api/tide/annotate/deliver", { pane, doc, submit })
  return { delivered: answer.delivered === true, submitted: answer.submitted === true, ...(answer.held ? { held: cleanLine(answer.held) } : {}), count: answer.count ?? 0 }
}

/** What a delivery answer means, for the status line. */
export function deliveryMessage(result: Delivery, where: string): string {
  if (result.held) return `Held (${result.held}): someone is typing in ${where} or it is busy. Nothing was pasted; the marks are kept.`
  if (!result.delivered) return `Nothing was delivered to ${where}.`
  const marks = `${result.count} mark${result.count === 1 ? "" : "s"}`
  if (result.submitted) return `Delivered ${marks} into ${where} and pressed Enter: the agent is working on them.`
  return `Delivered ${marks} into ${where}, not sent: Enter was not pressed there.`
}

/** The block a mark is anchored in: the first whose text holds its quoted words. */
export function blockOf(mark: Mark, blocks: readonly ReplyBlock[]): number | undefined {
  if (mark.block !== undefined) return blocks.some((block) => block.index === mark.block) ? mark.block : undefined
  return blocks.find((block) => marksOn(block, [mark]).length > 0)?.index
}

/** The marks anchored in a block: their quoted words are in its text. */
export function marksOn(block: ReplyBlock, marks: readonly Mark[]): Mark[] {
  const text = block.text.replace(/\s+/g, " ")
  return marks.filter((mark) => mark.block !== undefined ? mark.block === block.index : mark.quote && text.includes(mark.quote.replace(/\s+/g, " ").slice(0, 80)))
}
