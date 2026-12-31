/**
 * The disk and tmux behind /plans (lib/plan-room.ts holds what they mean).
 *
 * The plugin miette-plan-insight keeps one folder per planning session: `seat.json`, each plan version
 * as `plan-<stamp>.md`, each filed reading as `insight-<stamp>.md`. Its files are the record and the
 * wheel holds a copy, so a page draws from here at once and asks the wheel only for the episodes.
 *
 * Answering a plan types into a live agent's dialog. Each step reads the screen before the next one and
 * stops when the screen is not what the step expects, and Enter is pressed once: a second Enter could
 * answer the question that follows.
 */

import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { appendFile, mkdir, readFile, readdir } from "node:fs/promises"
import { homedir } from "node:os"
import { basename, join } from "node:path"
import { promisify } from "node:util"
import { sendKeys, sendPaneKey, type SendKeysOptions } from "@miadi/tide"
import { getLedger } from "@miadi/voice"
import { boxHolds, composeAnswer, parsePlanDialog, planPlaces, readReading, roomTitle, type ChangeAnswer, type DialogKind, type PlanDialog, type PlanReading } from "@/lib/plan-room"
import { sessionFolds } from "@/lib/tide-sessions-server"
import { wheel } from "@/lib/wheel"

const pExecFile = promisify(execFile)
const KEY = /^[A-Za-z0-9][\w.:-]{0,239}$/
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const ANSWERS_FILE = "miette_answers.jsonl"
/** The longest answer: the dialog's box must show it whole before Enter is pressed. */
const ANSWER_MAX = 3_000

export const isRoomKey = (id: string) => KEY.test(id) && !id.includes("..")

/** Where the plugin keeps its seats (scripts/lib.mjs `stateRoot`). */
export function seatsRoot(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_MIETTE_STATE_DIR?.trim() || join(env.XDG_STATE_HOME?.trim() || join(homedir(), ".local", "state"), "miadi-miette-plan-insight")
}
const captureRoot = (env: NodeJS.ProcessEnv = process.env) => env.MIADI_SESSIONDATA_ROOT?.trim() || "/src/_sessiondata"
/** Where `miette-plan-insight file` puts the reading: the session's capture, or the seat's own folder for a mission. */
const plansDir = (id: string) => join(SESSION_ID.test(id) ? join(captureRoot(), id) : join(seatsRoot(), id, id), "plans")

interface SeatFile {
  planning_session?: string
  planning_tmux?: string | null
  seat?: string
  mission?: string | null
  episode?: string | null
  last_plan?: string
  carrier?: string
  insights?: { at: string; file: string; plan: string | null; summary?: string }[]
}

async function readSeat(id: string): Promise<SeatFile | null> {
  if (!isRoomKey(id)) return null
  try {
    return JSON.parse(await readFile(join(seatsRoot(), id, "seat.json"), "utf8")) as SeatFile
  } catch {
    return null
  }
}

/** A file the seat names, read only from the seat's own folder. */
const readOwn = async (id: string, path: string | null | undefined): Promise<string | null> => (path ? readFile(join(seatsRoot(), id, basename(path)), "utf8").catch(() => null) : null)

/** `plan-261231053316287.md` says when, in the host's own time. */
export function stampOf(file: string | null | undefined): string | null {
  const m = /-(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\d*\.md$/.exec(file ?? "")
  return m ? new Date(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0)).toISOString() : null
}

// ── tmux ────────────────────────────────────────────────────────────────────

const tmux = async (args: string[]) => (await pExecFile(process.env.TIDE_TMUX_BIN?.trim() || "tmux", args, { timeout: 5_000, maxBuffer: 4_000_000 })).stdout

export interface LivePane { pane: string; session: string; command: string }

async function livePanes(): Promise<LivePane[]> {
  const out = await tmux(["list-panes", "-a", "-F", "#{pane_id}\t#{session_name}\t#{pane_current_command}"]).catch(() => "")
  return out.split("\n").filter(Boolean).map((l) => l.split("\t")).map(([pane, session, command]) => ({ pane, session, command }))
}

/** The pane an agent runs in, of a session known by its exact name. */
function paneOf(panes: LivePane[], session: string | null | undefined): LivePane | null {
  const own = session ? panes.filter((p) => p.session === session) : []
  return own.find((p) => /claude|node/i.test(p.command)) ?? own[0] ?? null
}

const screenOf = (pane: string) => tmux(["capture-pane", "-p", "-J", "-t", pane])

/** What a person was shown: the plan version and the choices. An answer carries it back, so it answers that plan and no other. */
export function dialogFingerprint(dialog: PlanDialog, plan: string | null): string {
  return createHash("sha256").update(JSON.stringify([dialog.plan_file, plan, dialog.options.map((o) => [o.n, o.kind, o.kind === "change" ? "" : o.text])])).digest("hex").slice(0, 16)
}

// ── the list and the room ───────────────────────────────────────────────────

export interface RoomLine {
  id: string
  title: string
  recommendation: PlanReading["recommendation"]
  changes: number
  presented_at: string | null
  read_at: string | null
  planner: string | null
  mission: string | null
  /** the plan's dialog is open on its agent's screen */
  waits: boolean
  /** the session that presented it runs */
  planner_live: boolean
  /** what the person last answered to this version from the page */
  answered: DialogKind | null
  /** Miette's seat runs */
  seat_live: boolean
}

export async function listRooms(): Promise<RoomLine[]> {
  const ids = (await readdir(seatsRoot(), { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && d.name !== "seats").map((d) => d.name)
  const panes = await livePanes()
  const lines = await Promise.all(ids.map(async (id): Promise<RoomLine | null> => {
    const seat = await readSeat(id)
    if (!seat) return null
    const filed = seat.insights?.at(-1)
    const [plan, reading, answers] = await Promise.all([readOwn(id, seat.last_plan), readOwn(id, filed?.file), readAnswers(id)])
    const last = seat.last_plan ? basename(seat.last_plan) : null
    const read = reading ? readReading(reading) : null
    const pane = paneOf(panes, seat.planning_tmux)
    const dialog = pane ? parsePlanDialog(await screenOf(pane.pane).catch(() => "")) : null
    return {
      id,
      title: roomTitle(plan, reading, id),
      recommendation: read?.recommendation ?? null,
      changes: read?.changes.length ?? 0,
      presented_at: stampOf(seat.last_plan),
      read_at: filed?.at ?? null,
      planner: seat.planning_tmux ?? null,
      mission: seat.mission ?? null,
      waits: Boolean(dialog),
      planner_live: Boolean(pane),
      answered: answers.filter((a) => a.plan === last).at(-1)?.act ?? null,
      seat_live: Boolean(paneOf(panes, seat.seat)),
    }
  }))
  return lines.filter((l): l is RoomLine => l !== null).sort((a, b) => Number(b.waits) - Number(a.waits) || (b.presented_at ?? "").localeCompare(a.presented_at ?? ""))
}

/** One line of `plans/miette_answers.jsonl` (rispecs/plan-room/04-records-and-plugin.spec.md). */
export interface SentAnswer {
  v: 1
  at: string
  by: { name: string; person_id: string } | null
  /** the versions answered, by file name */
  plan: string | null
  reading: string | null
  act: DialogKind
  changes: ChangeAnswer[]
  words: string
  /** the line that was typed, null for an approval */
  text: string | null
  modality: "text"
}

/** What the page sends: the versions it showed, the person's choices, and the exact text they read. */
export interface AnswerRequest {
  expect: string
  option: number
  reading: string | null
  changes: ChangeAnswer[]
  words: string
  text: string | null
}

export interface SeatPlace {
  tmux: string | null
  /** its pane, when it runs */
  pane: string | null
  /** its agent session, to resume it when it does not */
  session_id: string | null
}

export interface PlanRoom {
  id: string
  mission: string | null
  title: string
  plan: { file: string | null; markdown: string; at: string | null; version: number; versions: number; places: string[] } | null
  /** `path` names this version's own file: the copy in plans/ is replaced by her next reading */
  reading: (PlanReading & { file: string; markdown: string; at: string; path: string; version: number; answers_this_plan: boolean; plan_version: number | null }) | null
  seat: SeatPlace & { listening: boolean }
  planner: SeatPlace & { dialog: (PlanDialog & { fingerprint: string }) | null }
  voice: { id: string; audio: string } | null
  answers: SentAnswer[]
}

const sessionIdOf = (name: string | null | undefined): string | null => {
  if (!name) return null
  try {
    return sessionFolds().filter((f) => f.tmux_session === name).sort((a, b) => (a.last_seen ?? "").localeCompare(b.last_seen ?? "")).at(-1)?.session_id ?? null
  } catch {
    return null
  }
}

async function listening(id: string): Promise<boolean> {
  try {
    const { pid } = JSON.parse(await readFile(join(seatsRoot(), id, "listener.pid"), "utf8")) as { pid: number | null }
    if (!pid) return false
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** The voice Miette gave this reading: the newest one published from her seat since she filed it. */
async function voiceOf(seat: string | undefined, since: string | undefined): Promise<PlanRoom["voice"]> {
  if (!seat || !since) return null
  try {
    const { messages } = await getLedger().read()
    const mine = messages.filter((m) => m.audio_file && m.timestamp >= since && JSON.stringify(m.origin ?? null).includes(`"${seat}"`))
    const last = mine.sort((a, b) => a.timestamp.localeCompare(b.timestamp)).at(-1)
    return last?.audio_file ? { id: last.id, audio: last.audio_file } : null
  } catch {
    return null
  }
}

async function readAnswers(id: string): Promise<SentAnswer[]> {
  const raw = await readFile(join(plansDir(id), ANSWERS_FILE), "utf8").catch(() => "")
  return raw.split("\n").flatMap((l) => { try { return l.trim() ? [JSON.parse(l) as SentAnswer] : [] } catch { return [] } })
}

export async function readRoom(id: string): Promise<PlanRoom | null> {
  const seat = await readSeat(id)
  if (!seat) return null
  const filed = seat.insights?.at(-1)
  const [files, plan, reading, panes, heard, voice, answers] = await Promise.all([
    readdir(join(seatsRoot(), id)).catch(() => [] as string[]),
    readOwn(id, seat.last_plan),
    readOwn(id, filed?.file),
    livePanes(),
    listening(id),
    voiceOf(seat.seat, filed?.at),
    readAnswers(id),
  ])
  const versions = files.filter((f) => /^plan-.*\.md$/.test(f)).sort()
  const last = seat.last_plan ? basename(seat.last_plan) : null
  const planner = paneOf(panes, seat.planning_tmux)
  const mine = paneOf(panes, seat.seat)
  const dialog = planner ? parsePlanDialog(await screenOf(planner.pane).catch(() => "")) : null
  return {
    id,
    mission: seat.mission ?? null,
    title: roomTitle(plan, reading, id),
    plan: plan ? { file: last, markdown: plan, at: stampOf(last), version: last ? versions.indexOf(last) + 1 : versions.length, versions: versions.length, places: planPlaces(plan) } : null,
    reading: reading && filed ? { ...readReading(reading), file: basename(filed.file), markdown: reading, at: filed.at, path: join(seatsRoot(), id, basename(filed.file)), version: seat.insights?.length ?? 1, answers_this_plan: !filed.plan || basename(filed.plan) === last, plan_version: filed.plan && versions.includes(basename(filed.plan)) ? versions.indexOf(basename(filed.plan)) + 1 : null } : null,
    seat: { tmux: seat.seat ?? null, pane: mine?.pane ?? null, session_id: mine ? null : sessionIdOf(seat.seat), listening: heard },
    planner: { tmux: seat.planning_tmux ?? null, pane: planner?.pane ?? null, session_id: planner ? null : SESSION_ID.test(id) ? id : sessionIdOf(seat.planning_tmux), dialog: dialog ? { ...dialog, fingerprint: dialogFingerprint(dialog, last) } : null },
    voice,
    answers,
  }
}

/** The episodes the wheel holds this reading under. The wheel is another host, so the page asks after it has drawn. */
export async function roomEpisodes(id: string): Promise<{ path: string; number?: number }[]> {
  const url = `${wheel().baseUrl.replace(/\/+$/, "")}/api/plan-perspectives?id=${encodeURIComponent(`plan-perspective:${id}`)}`
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" })
  if (!r.ok) throw new Error(`the wheel answered ${r.status}`)
  const body = (await r.json()) as { plan_perspectives?: { episodes?: { path: string; number?: number }[] }[] }
  return body.plan_perspectives?.[0]?.episodes ?? []
}

// ── answering the dialog ────────────────────────────────────────────────────

export class AnswerRefused extends Error {
  constructor(message: string, readonly status: number, readonly code: string) { super(message) }
}

export interface AnswerDeps {
  screen: (pane: string) => Promise<string>
  key: (pane: string, key: "Up" | "Down" | "Enter") => Promise<unknown>
  type: (pane: string, text: string) => Promise<unknown>
  wait: (ms: number) => Promise<void>
}

const liveDeps = (gate: SendKeysOptions["gate"]): AnswerDeps => ({
  screen: screenOf,
  key: (pane, key) => sendPaneKey(pane, key, { gate }),
  type: (pane, text) => sendKeys(pane, text, { submit: false, gate }),
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
})

/** Reads the screen until `ok`, for at most `tries` readings. */
async function until(deps: AnswerDeps, pane: string, ok: (d: PlanDialog | null) => boolean, tries = 12): Promise<PlanDialog | null | undefined> {
  for (let i = 0; i < tries; i += 1) {
    const d = parsePlanDialog(await deps.screen(pane))
    if (ok(d)) return d
    await deps.wait(150)
  }
  return undefined
}

/** Move to one choice of the open dialog, type into it when it takes words, and press Enter once. */
export async function answerDialog(input: { pane: string; plan: string | null; expect: string; option: number; text: string | null }, deps: AnswerDeps): Promise<{ kind: DialogKind; closed: boolean }> {
  const shown = parsePlanDialog(await deps.screen(input.pane))
  if (!shown) throw new AnswerRefused("Nothing was sent: the plan is no longer waiting on that screen.", 409, "no_dialog")
  if (dialogFingerprint(shown, input.plan) !== input.expect) throw new AnswerRefused("Nothing was sent: the plan or its choices changed since this page showed them. Read it again.", 409, "changed")
  const target = shown.options.find((o) => o.n === input.option)
  // A send that stopped after typing left this same answer in the box: it is sent, not typed twice.
  const there = target?.kind === "change" && Boolean(input.text) && boxHolds(shown.typed, input.text ?? "")
  if (shown.typed && !there) throw new AnswerRefused("Nothing was sent: somebody has words typed in that dialog already.", 409, "typed")
  if (!target) throw new AnswerRefused("That dialog has no such choice.", 400, "no_choice")
  if ((target.kind === "change") !== Boolean(input.text)) throw new AnswerRefused(target.kind === "change" ? "Say what to change." : "That choice takes no words.", 400, "words")

  const at = shown.options.findIndex((o) => o.selected)
  const to = shown.options.indexOf(target)
  for (let i = 0; i < Math.abs(to - at); i += 1) {
    await deps.key(input.pane, to > at ? "Down" : "Up")
    await deps.wait(120)
  }
  if (!(await until(deps, input.pane, (d) => Boolean(d?.options.find((o) => o.n === input.option)?.selected)))) throw new AnswerRefused("Nothing was sent: the dialog did not move to that choice.", 409, "not_moved")
  if (input.text) {
    const text = input.text
    if (!there) await deps.type(input.pane, text)
    if (!(await until(deps, input.pane, (d) => boxHolds(d?.typed ?? null, text), 20))) throw new AnswerRefused("Your words are typed in the dialog and were not sent: the screen does not show them whole. Press Send again, or look at the agent's session in the cockpit.", 409, "not_shown")
  }
  await deps.key(input.pane, "Enter")
  return { kind: target.kind, closed: (await until(deps, input.pane, (d) => d === null)) !== undefined }
}

/**
 * The line to type, written again from the choices and held against the text the person read. A reading
 * filed since the page drew would give the same code another meaning, so it refuses too.
 */
export function settleText(input: AnswerRequest, reading: { file: string; path: string; changes: PlanReading["changes"] } | null): string | null {
  if (input.reading !== (reading?.file ?? null)) throw new AnswerRefused("Nothing was sent: Miette filed another reading since this page showed hers. Read it, then answer.", 409, "changed")
  if (input.text === null) return null
  const text = composeAnswer({ changes: input.changes, words: input.words }, { changes: reading?.changes ?? [], path: reading?.path ?? "" })
  if (text !== input.text) throw new AnswerRefused("Nothing was sent: the answer you read is not the one your choices give now. Read it again.", 409, "changed")
  if (!text) throw new AnswerRefused("Say what to change.", 400, "words")
  if (text.length > ANSWER_MAX) throw new AnswerRefused(`Nothing was sent: the answer has ${text.length.toLocaleString("en-US")} characters, and the dialog takes ${ANSWER_MAX.toLocaleString("en-US")}.`, 400, "too_long")
  return text
}

export async function answerPlan(id: string, input: AnswerRequest & { by: SentAnswer["by"] }, gate: SendKeysOptions["gate"]): Promise<{ kind: DialogKind; closed: boolean; answer: SentAnswer; recorded: boolean }> {
  const seat = await readSeat(id)
  const pane = paneOf(await livePanes(), seat?.planning_tmux)
  if (!seat || !pane) throw new AnswerRefused("Nothing was sent: the planning session does not run.", 409, "not_running")
  const plan = seat.last_plan ? basename(seat.last_plan) : null
  const filed = seat.insights?.at(-1)
  const markdown = await readOwn(id, filed?.file)
  // What she asked of an earlier version is no answer to this one.
  const onThisPlan = !filed?.plan || basename(filed.plan) === plan
  const reading = markdown && filed ? { file: basename(filed.file), path: join(seatsRoot(), id, basename(filed.file)), changes: onThisPlan ? readReading(markdown).changes : [] } : null
  const text = settleText(input, reading)
  const done = await answerDialog({ pane: pane.pane, plan, expect: input.expect, option: input.option, text }, liveDeps(gate))
  // An approval sends none of the choices, so its line holds none as decided.
  const said = new Map(text ? input.changes.map((c) => [c.code, c]) : [])
  const answer: SentAnswer = {
    v: 1,
    at: new Date().toISOString(),
    by: input.by,
    plan,
    reading: onThisPlan ? reading?.file ?? null : null,
    act: done.kind,
    changes: (reading?.changes ?? []).map((c) => ({ code: c.code, choice: said.get(c.code)?.choice ?? null, note: said.get(c.code)?.note ?? "" })),
    words: text ? input.words : "",
    text,
    modality: "text",
  }
  // Kept beside the reading it answers. The agent already has it, so a disk that refuses does not make it unsent.
  const recorded = await mkdir(plansDir(id), { recursive: true }).then(() => appendFile(join(plansDir(id), ANSWERS_FILE), `${JSON.stringify(answer)}\n`)).then(() => true, () => false)
  return { ...done, answer, recorded }
}

/** The planning session's pane, for the gate that asks who may write to it. */
export async function plannerPane(id: string): Promise<string | null> {
  const seat = await readSeat(id)
  return paneOf(await livePanes(), seat?.planning_tmux)?.pane ?? null
}
