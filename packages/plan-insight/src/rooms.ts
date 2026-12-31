/**
 * The plans of one host: the folder the plugin miette-plan-insight keeps for each planning session.
 *
 * `seat.json` says what the seat serves, each plan version is `plan-<stamp>.md` and each filed reading
 * `insight-<stamp>.md`. These files are the record. What the folder does not know, which panes run and
 * what their screens show, comes from the host in `live`: without it a room is read with no pane, no
 * dialog and no voice. A room's id is one path segment, and a file `seat.json` names is read only from
 * the seat's own folder.
 */

import { randomUUID } from "node:crypto"
import { appendFile, mkdir, readFile, readdir } from "node:fs/promises"
import { homedir } from "node:os"
import { basename, isAbsolute, join, relative } from "node:path"
import { AnswerRefused, answerDialog, dialogFingerprint, settleText, type AnswerDeps } from "./answer"
import { actText, agentDoing, parsePlanDialog, planPlaces, readActs, readReading, roomTitle, type ActAsk, type ActRequest, type AnswerRequest, type AskedAct, type DialogKind, type Person, type PlanRoom, type ReadingChange, type RoomLine, type SentAnswer } from "./reading"

export const ANSWERS_FILE = "miette_answers.jsonl"
export const ACTS_FILE = "miette_acts.jsonl"

const KEY = /^[A-Za-z0-9][\w.:-]{0,239}$/
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isRoomKey = (id: string): boolean => KEY.test(id) && !id.includes("..")

/** Where the plugin keeps its seats: `MIADI_MIETTE_STATE_DIR`, else the user's state folder. */
export const defaultSeatsRoot = (env: NodeJS.ProcessEnv = process.env): string => env.MIADI_MIETTE_STATE_DIR?.trim() || join(env.XDG_STATE_HOME?.trim() || join(homedir(), ".local", "state"), "miadi-miette-plan-insight")
/** Where session captures live: `MIADI_SESSIONDATA_ROOT`. */
export const defaultCaptureRoot = (env: NodeJS.ProcessEnv = process.env): string => env.MIADI_SESSIONDATA_ROOT?.trim() || "/src/_sessiondata"

export interface LivePane { pane: string; session: string; command: string }

/** What the host knows and the folder does not. */
export interface RoomsLive {
  panes: () => Promise<LivePane[]>
  screen: (pane: string) => Promise<string>
  /** the agent session that ran in a tmux session at that time, to resume it: the name may be another's by now */
  sessionIdOf?: (tmux: string, at: string | null) => string | null | Promise<string | null>
  /** the newest voice published from her seat since a time */
  voiceOf?: (seat: string, since: string) => Promise<PlanRoom["voice"]>
}

export interface PlanRoomsOptions { seatsRoot?: string; captureRoot?: string; live?: RoomsLive; now?: () => Date }

interface SeatFile {
  planning_tmux?: string | null
  seat?: string
  mission?: string | null
  last_plan?: string
  plans_dir?: string
  insights?: { at: string; file: string; plan: string | null }[]
}

export interface PlanRooms {
  /** every plan kept on this host, those that wait for an answer first */
  list: () => Promise<RoomLine[]>
  read: (id: string) => Promise<PlanRoom | null>
  /** the panes a write would reach, for the gate that asks who may write there */
  panes: (id: string) => Promise<{ planner: string | null; seat: string | null }>
  /** press the person's answer in the plan dialog, and keep it beside the reading it answers */
  answer: (id: string, input: AnswerRequest & { by: Person | null }, deps: AnswerDeps) => Promise<{ kind: DialogKind; closed: boolean; answer: SentAnswer; recorded: boolean }>
  /** ask her to act toward the planning session. `heard` says whether her listener runs */
  ask: (id: string, input: ActAsk & { by: Person | null }) => Promise<{ asked: AskedAct; heard: boolean }>
}

/** `plan-261231053316287.md` says when, in the host's own time. */
export function stampOf(file: string | null | undefined): string | null {
  const m = /-(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\d*\.md$/.exec(file ?? "")
  return m ? new Date(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0)).toISOString() : null
}

/** The pane an agent runs in, of a session known by its exact name. */
function paneOf(panes: LivePane[], session: string | null | undefined): LivePane | null {
  const own = session ? panes.filter((p) => p.session === session) : []
  return own.find((p) => /claude|node/i.test(p.command)) ?? own[0] ?? null
}

const within = (path: string, root: string) => { const r = relative(root, path); return Boolean(r) && !r.startsWith("..") && !isAbsolute(r) }
const jsonLines = <T>(raw: string): T[] => raw.split("\n").flatMap((l) => { try { return l.trim() ? [JSON.parse(l) as T] : [] } catch { return [] } })

export function openPlanRooms(options: PlanRoomsOptions = {}): PlanRooms {
  const seatsRoot = options.seatsRoot ?? defaultSeatsRoot()
  const captureRoot = options.captureRoot ?? defaultCaptureRoot()
  const live = options.live
  const now = () => (options.now?.() ?? new Date()).toISOString()
  const livePanes = async () => (live ? live.panes().catch(() => []) : [])
  const screenOf = async (pane: string) => (live ? live.screen(pane).catch(() => "") : "")

  async function readSeat(id: string): Promise<SeatFile | null> {
    if (!isRoomKey(id)) return null
    try {
      return JSON.parse(await readFile(join(seatsRoot, id, "seat.json"), "utf8")) as SeatFile
    } catch {
      return null
    }
  }
  const readOwn = async (id: string, path: string | null | undefined) => (path ? readFile(join(seatsRoot, id, basename(path)), "utf8").catch(() => null) : null)

  /** Where the plugin files the reading. It says so itself; an older one files by the rule of Claude Code sessions. */
  function plansDir(id: string, seat: SeatFile): string {
    const said = seat.plans_dir
    if (said && isAbsolute(said) && (within(said, captureRoot) || within(said, join(seatsRoot, id)))) return said
    return join(SESSION_ID.test(id) ? join(captureRoot, id) : join(seatsRoot, id, id), "plans")
  }
  const ledger = (id: string, seat: SeatFile, file: string) => readFile(join(plansDir(id, seat), file), "utf8").catch(() => "")
  const append = (id: string, seat: SeatFile, file: string, line: unknown) =>
    mkdir(plansDir(id, seat), { recursive: true }).then(() => appendFile(join(plansDir(id, seat), file), `${JSON.stringify(line)}\n`))

  /** Every room of this host by its id. */
  async function seats(): Promise<[string, SeatFile][]> {
    const ids = (await readdir(seatsRoot, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && d.name !== "seats").map((d) => d.name)
    return (await Promise.all(ids.map(async (id) => [id, await readSeat(id)] as const))).filter((s): s is [string, SeatFile] => s[1] !== null)
  }

  /**
   * The panes of a room's agent and of its Miette. A tmux name is used again by the next session, so it
   * belongs to the room that holds the latest plan presented under it: an answer to an older one would
   * reach an agent that never wrote it.
   */
  function panesOf(id: string, seat: SeatFile | null, all: [string, SeatFile][], panes: LivePane[]): { planner: LivePane | null; mine: LivePane | null } {
    const at = (s: SeatFile) => (s.last_plan ? basename(s.last_plan) : "")
    const passed = Boolean(seat?.planning_tmux) && all.some(([other, s]) => other !== id && s.planning_tmux === seat!.planning_tmux && at(s) > at(seat!))
    return passed || !seat ? { planner: null, mine: null } : { planner: paneOf(panes, seat.planning_tmux), mine: paneOf(panes, seat.seat) }
  }

  async function listening(id: string): Promise<boolean> {
    try {
      const { pid } = JSON.parse(await readFile(join(seatsRoot, id, "listener.pid"), "utf8")) as { pid: number | null }
      if (!pid) return false
      process.kill(pid, 0)
      return true
    } catch (e) {
      return (e as NodeJS.ErrnoException)?.code === "EPERM"
    }
  }

  /** The newest reading, with its own path. What she asked of an earlier version is no answer to this one. */
  async function filedReading(id: string, seat: SeatFile): Promise<{ file: string; path: string; onThisPlan: boolean; changes: ReadingChange[]; acts: ReadingChange[] } | null> {
    const filed = seat.insights?.at(-1)
    const markdown = await readOwn(id, filed?.file)
    if (!markdown || !filed) return null
    const file = basename(filed.file)
    const onThisPlan = !filed.plan || basename(filed.plan) === (seat.last_plan ? basename(seat.last_plan) : null)
    const read = readReading(markdown)
    return { file, path: join(seatsRoot, id, file), onThisPlan, changes: onThisPlan ? read.changes : [], acts: onThisPlan ? read.acts : [] }
  }

  async function read(id: string): Promise<PlanRoom | null> {
    const seat = await readSeat(id)
    if (!seat) return null
    const filed = seat.insights?.at(-1)
    const [files, plan, reading, { planner, mine }, heard, voice, answers, acts] = await Promise.all([
      readdir(join(seatsRoot, id)).catch(() => [] as string[]),
      readOwn(id, seat.last_plan),
      readOwn(id, filed?.file),
      Promise.all([seats(), livePanes()]).then(([all, panes]) => panesOf(id, seat, all, panes)),
      listening(id),
      seat.seat && filed && live?.voiceOf ? live.voiceOf(seat.seat, filed.at).catch(() => null) : null,
      ledger(id, seat, ANSWERS_FILE).then((raw) => jsonLines<SentAnswer>(raw)),
      ledger(id, seat, ACTS_FILE).then(readActs),
    ])
    const versions = files.filter((f) => /^plan-.*\.md$/.test(f)).sort()
    const last = seat.last_plan ? basename(seat.last_plan) : null
    const answeredPlan = filed?.plan ? basename(filed.plan) : null
    const screen = planner ? await screenOf(planner.pane) : ""
    const dialog = parsePlanDialog(screen)
    const sessionIdOf = async (tmux: string | null | undefined, at: string | null) => (tmux && live?.sessionIdOf ? live.sessionIdOf(tmux, at) : null)
    return {
      id,
      mission: seat.mission ?? null,
      title: roomTitle(plan, reading, id),
      plan: plan ? { file: last, markdown: plan, at: stampOf(last), version: last ? versions.indexOf(last) + 1 : versions.length, versions: versions.length, files: versions, places: planPlaces(plan) } : null,
      reading: reading && filed ? { ...readReading(reading), file: basename(filed.file), markdown: reading, at: filed.at, path: join(seatsRoot, id, basename(filed.file)), version: seat.insights?.length ?? 1, answers_this_plan: !answeredPlan || answeredPlan === last, plan_version: answeredPlan && versions.includes(answeredPlan) ? versions.indexOf(answeredPlan) + 1 : null } : null,
      seat: { tmux: seat.seat ?? null, pane: mine?.pane ?? null, session_id: mine ? null : await sessionIdOf(seat.seat, filed?.at ?? stampOf(last)), listening: heard, doing: mine ? agentDoing(await screenOf(mine.pane)) : null },
      planner: { tmux: seat.planning_tmux ?? null, pane: planner?.pane ?? null, session_id: planner ? null : SESSION_ID.test(id) ? id : await sessionIdOf(seat.planning_tmux, stampOf(last)), doing: dialog ? null : agentDoing(screen), dialog: dialog ? { ...dialog, fingerprint: dialogFingerprint(dialog, last) } : null },
      voice,
      answers,
      acts,
    }
  }

  async function list(): Promise<RoomLine[]> {
    const [all, panes] = await Promise.all([seats(), livePanes()])
    const lines = await Promise.all(all.map(async ([id, seat]): Promise<RoomLine> => {
      const filed = seat.insights?.at(-1)
      const [plan, reading, answers, acts] = await Promise.all([readOwn(id, seat.last_plan), readOwn(id, filed?.file), ledger(id, seat, ANSWERS_FILE).then((raw) => jsonLines<SentAnswer>(raw)), ledger(id, seat, ACTS_FILE).then(readActs)])
      const last = seat.last_plan ? basename(seat.last_plan) : null
      const said = reading ? readReading(reading) : null
      const { planner: pane, mine } = panesOf(id, seat, all, panes)
      const screen = pane ? await screenOf(pane.pane) : ""
      const waits = Boolean(parsePlanDialog(screen))
      return {
        id,
        title: roomTitle(plan, reading, id),
        recommendation: said?.recommendation ?? null,
        changes: said?.changes.length ?? 0,
        presented_at: stampOf(seat.last_plan),
        read_at: filed?.at ?? null,
        planner: seat.planning_tmux ?? null,
        mission: seat.mission ?? null,
        waits,
        planner_live: Boolean(pane),
        planner_doing: waits ? null : agentDoing(screen),
        answered: answers.filter((a) => a.plan === last).at(-1)?.act ?? (acts.some((a) => a.act === "carry" && a.plan === last && a.state !== "not_done") ? "change" : null),
        seat_live: Boolean(mine),
      }
    }))
    return lines.sort((a, b) => Number(b.waits) - Number(a.waits) || (b.presented_at ?? "").localeCompare(a.presented_at ?? ""))
  }

  return {
    list,
    read,
    async panes(id) {
      const seat = await readSeat(id)
      const { planner, mine } = panesOf(id, seat, await seats(), seat ? await livePanes() : [])
      return { planner: planner?.pane ?? null, seat: mine?.pane ?? null }
    },
    async answer(id, input, deps) {
      const seat = await readSeat(id)
      const { planner: pane } = panesOf(id, seat, await seats(), await livePanes())
      if (!seat || !pane) throw new AnswerRefused("Nothing was sent: the planning session does not run.", 409, "not_running")
      const plan = seat.last_plan ? basename(seat.last_plan) : null
      const reading = await filedReading(id, seat)
      const text = settleText(input, reading)
      const done = await answerDialog({ pane: pane.pane, plan, expect: input.expect, option: input.option, text }, deps)
      // An approval sends none of the choices, so its line holds none as decided.
      const said = new Map(text ? input.changes.map((c) => [c.code, c]) : [])
      const answer: SentAnswer = {
        v: 1,
        at: now(),
        by: input.by,
        plan,
        reading: reading?.onThisPlan ? reading.file : null,
        act: done.kind,
        changes: (reading?.changes ?? []).map((c) => ({ code: c.code, choice: said.get(c.code)?.choice ?? null, note: said.get(c.code)?.note ?? "", title: c.title })),
        words: text ? input.words : "",
        text,
        modality: "text",
      }
      // The agent already has it, so a disk that refuses the line does not make it unsent.
      const recorded = await append(id, seat, ANSWERS_FILE, answer).then(() => true, () => false)
      return { ...done, answer, recorded }
    },
    async ask(id, input) {
      const seat = await readSeat(id)
      if (!seat) throw new AnswerRefused("Miette holds no plan under that id on this host.", 404, "not_running")
      const { planner: pane, mine } = panesOf(id, seat, await seats(), await livePanes())
      if (!mine) throw new AnswerRefused("Nothing was asked: Miette's seat does not run.", 409, "not_running")
      const reading = await filedReading(id, seat)
      let title = "Take your answer to the planning session"
      let text: string
      if (input.act === "offered") {
        if (input.reading !== (reading?.file ?? null)) throw new AnswerRefused("Nothing was asked: Miette filed another reading since this page showed hers. Read it, then ask.", 409, "changed")
        const act = reading?.acts.find((a) => a.code === input.code)
        if (!act) throw new AnswerRefused("Her reading offers no such act.", 400, "no_choice")
        text = actText(act, input.words)
        if (text !== input.text) throw new AnswerRefused("Nothing was asked: what you read is not what would be asked now. Read it again.", 409, "changed")
        title = act.title
      } else {
        if (!pane) throw new AnswerRefused("Nothing was asked: the planning session does not run.", 409, "not_running")
        // An open dialog is the person's to answer, and the page presses it for them. She never does.
        if (parsePlanDialog(await screenOf(pane.pane))) throw new AnswerRefused("Nothing was asked: the plan waits for your answer again. Answer it on this page.", 409, "changed")
        text = settleText(input, reading) ?? ""
        if (!text) throw new AnswerRefused("Say what to change.", 400, "words")
      }
      const line: ActRequest = { v: 1, id: randomUUID(), at: now(), by: input.by, plan: seat.last_plan ? basename(seat.last_plan) : null, reading: reading?.onThisPlan ? reading.file : null, act: input.act, code: input.act === "offered" ? input.code : null, title, text, changes: input.act === "carry" ? input.changes.map((c) => ({ ...c, title: reading?.changes.find((r) => r.code === c.code)?.title })) : [], words: input.words }
      await append(id, seat, ACTS_FILE, line)
      return { asked: { ...line, state: "asked", report: "", reported_at: null }, heard: await listening(id) }
    },
  }
}
