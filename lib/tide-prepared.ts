/**
 * A prepared session (jgwill/Miadi#1022): what someone set down for a person to start from the
 * cockpit's New session part. The record, the rules of its body, who sees it and what a list row
 * carries. React-free and without the file system, so the page, the routes and the tests share it
 * (tests/tide-prepared.test.mjs). The store on disk is lib/tide-prepared-store.ts.
 *
 * A record grants nothing. It fills the form that `POST /api/tide/teams/sessions` already
 * answers, and a start is refused or admitted there exactly as before.
 */

import { PREPARED_ID, PRIMER_MAX, SESSION_NAME, SHELL_ALONE, isModelId, isSessionModel, withMinute, type SessionModel, type StartValues } from "./tide-team-session"

export { PREPARED_ID }

export type PreparedState = "waiting" | "started" | "withdrawn"

/** Who prepared, started or withdrew it: a person, a person of the tailnet, or software holding the writer token. */
export type PreparedActor =
  | { kind: "person"; id: string; name: string }
  | { kind: "tailnet"; id: string; name: string }
  | { kind: "writer token" }

export interface PreparedSession {
  id: string
  team: string
  /** The name proposed for the session, without its minute. The person may change it before the start. */
  session: string
  folder: string
  /** A launcher's name, or null for a shell alone. */
  launch: string | null
  /** The id of a model of the list, or null for the launcher's own. */
  model: string | null
  remote: boolean
  prompt: string | null
  note: string | null
  prepared_by: PreparedActor
  /** The ids of the people who see it. Seeing it grants nothing. */
  shown_to: string[]
  created_at: string
  state: PreparedState
  /** `account`: where it was started, when it is not the service's own account (jgwill/Miadi#1301). */
  started?: { at: string; by: PreparedActor; session: string; pane: string | null; account?: string }
  withdrawn?: { at: string; by: PreparedActor }
}

/** What a person gives to prepare one. */
export type PreparedInput = Pick<PreparedSession, "team" | "session" | "folder" | "launch" | "model" | "remote" | "prompt" | "note" | "shown_to">

/** A record as a list shows it: everything but the prompt's words. */
export type PreparedRow = Omit<PreparedSession, "prompt"> & { prompt_bytes: number }

const TEAM_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/
const PERSON_ID = /^[A-Za-z0-9][A-Za-z0-9:._@-]{0,199}$/
export const NOTE_MAX = 500
export const SHOWN_TO_MAX = 50

const bytes = (text: string) => new TextEncoder().encode(text).length

/**
 * The body of POST /api/tide/prepared, or why not. The same rules as a start: a team id, a name
 * tmux keeps once its minute is added, a full path, a launcher this host offers or null, a model
 * of the list or null.
 */
export function parsePreparedBody(raw: unknown, launches: readonly string[], models: readonly SessionModel[]): { input: PreparedInput } | { error: string } {
  const b = (raw ?? {}) as Record<string, unknown>
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "")
  const team = text(b.team)
  if (!TEAM_ID.test(team)) return { error: "team must be a team id" }
  const session = text(b.session).replace(/\s+/g, "-").replace(/-+$/, "")
  if (!SESSION_NAME.test(withMinute(session, "0000000000"))) {
    return { error: "A session's name is a letter or digit, then letters, digits, _ @ + -, at most 189 before its minute." }
  }
  const folder = text(b.folder)
  if (!folder.startsWith("/") && !folder.startsWith("~")) return { error: "The folder must be a full path." }
  if (folder.includes("#") || folder.length > 1000) return { error: "The folder cannot hold # and is at most 1000 characters." }
  const launch = b.launch === null || b.launch === undefined ? null : text(b.launch)
  if (launch !== null && !launches.includes(launch)) return { error: `This host starts ${launches.join(", ")} or a shell alone.` }
  const model = isSessionModel(b.model, models) ? b.model : null
  if (!(b.model === null || b.model === undefined || b.model === "") && model === null) return { error: "model must be one of the models a session starts on, or absent." }
  if (model !== null && launch === null) return { error: "A model needs an agent: a shell alone starts none." }
  const prompt = typeof b.prompt === "string" && b.prompt.trim() ? b.prompt : null
  if (prompt !== null && launch === null) return { error: "A first prompt needs an agent: a shell alone reads none." }
  if (prompt !== null && bytes(prompt) > PRIMER_MAX) return { error: `The first prompt is longer than ${PRIMER_MAX} bytes.` }
  const note = text(b.note).replace(/\s+/g, " ") || null
  if (note !== null && note.length > NOTE_MAX) return { error: `The note is longer than ${NOTE_MAX} characters.` }
  const given = b.shown_to === undefined || b.shown_to === null ? [] : b.shown_to
  if (!Array.isArray(given) || given.length > SHOWN_TO_MAX) return { error: `shown_to is a list of at most ${SHOWN_TO_MAX} person ids.` }
  const shown_to: string[] = []
  for (const one of given) {
    const id = text(one)
    if (!PERSON_ID.test(id)) return { error: "shown_to holds person ids." }
    if (!shown_to.includes(id)) shown_to.push(id)
  }
  return { input: { team, session, folder, launch, model, remote: launch !== null && b.remote === true, prompt, note, shown_to } }
}

/**
 * Who is looking: a named person, or software holding the writer token. `on_behalf_of`: for an
 * agent, the persons who let it start sessions where they may (`start_sessions` on the service
 * relation, jgwill/Miadi#1203): what is shown to them is shown to it.
 */
export type PreparedViewer = { person: string; on_behalf_of?: readonly string[] } | { writer: true }

/**
 * Whether the record is shown to this viewer: a person it names, the person who prepared it, or,
 * for a record software prepared, software holding the writer token. Nobody else learns that it
 * exists. Seeing it is not a permission to start it.
 */
export function seesPrepared(record: Pick<PreparedSession, "prepared_by" | "shown_to">, viewer: PreparedViewer | null): boolean {
  if (!viewer) return false
  if ("writer" in viewer) return record.prepared_by.kind === "writer token"
  const shownTo = (person: string) => record.shown_to.includes(person) || (record.prepared_by.kind === "person" && record.prepared_by.id === person)
  return shownTo(viewer.person) || (viewer.on_behalf_of ?? []).some(shownTo)
}

/** Whether this viewer may withdraw it: whoever prepared it, or an admin it is shown to. */
export function mayWithdrawPrepared(record: Pick<PreparedSession, "prepared_by" | "shown_to">, viewer: PreparedViewer | null, admin = false): boolean {
  if (!viewer || !seesPrepared(record, viewer)) return false
  if ("writer" in viewer) return true
  return admin || (record.prepared_by.kind === "person" && record.prepared_by.id === viewer.person)
}

export function preparedRow(record: PreparedSession): PreparedRow {
  const { prompt, ...rest } = record
  return { ...rest, prompt_bytes: prompt ? bytes(prompt) : 0 }
}

/** The link that opens it in the cockpit. It carries the id and never the prompt. */
export function preparedHref(id: string): string {
  return `/tide?view=new&prepared=${encodeURIComponent(id)}`
}

/** Who prepared it, in a few words. */
export function actorName(actor: PreparedActor): string {
  return actor.kind === "writer token" ? "the factory" : actor.name
}

/**
 * What the New session form holds once a record fills it. A launcher this host no longer offers
 * becomes the host's first; the folder is the record's own, so a team's default does not replace it.
 * A record names no account: the one the person chose stays (`account`).
 */
export function startValuesOf(record: Pick<PreparedSession, "team" | "session" | "folder" | "launch" | "model" | "remote" | "prompt">, launches: readonly string[], account = ""): StartValues {
  const offered = record.launch !== null && launches.includes(record.launch)
  return {
    account,
    team: record.team,
    typed: record.session,
    folder: record.folder,
    folderTouched: true,
    launch: record.launch === null ? SHELL_ALONE : offered ? record.launch : "",
    model: record.launch !== null && isModelId(record.model) ? record.model : "",
    remote: record.remote,
    // A prepared record does not carry Code Mode (jgwill/Miadi#1082): the person turns it on in the form.
    codeMode: false,
    prompt: record.prompt ?? "",
  }
}
