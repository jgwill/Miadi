/**
 * The take-up model answers beside each follow-up of a screenwalk: an agent can take it, a person comes first, it may be
 * finished, another record may carry it, or it is not a task (Guillaume's take of 2026-12-22, Episode 587,
 * miadi-chronicle://587). The model is `rispecs/screenwalk-entry-door/follow-up-take-up.dmdf.json`, a copy of the
 * episode's. It runs here, in the server, through the function `smcx decide` calls.
 *
 * When: once a registration or an amendment that bore follow-ups is landed and answered (`scheduleTakeUp`), and when
 * someone asks for it (`POST …/followups { take_up }`). A registration never waits for it and never fails because of it.
 * Only the walks whose follow-ups are born at registration are read. No timer asks for anything.
 *
 * What is kept: one `take-up-read` event in the walk's follow-up log, and, for a real walk, the run's whole line in the
 * model's ledger on this host (`~/.miadi/decisions/follow-up-take-up.jsonl`, or `FOLLOW_UP_TAKE_UP_LEDGER`), where a
 * person's rulings are written beside it. An answer is kept only when every question was answered: the model's own
 * fallback is no answer, so a run that failed leaves the follow-up not read.
 *
 * Server only. Ref: jgwill/Miadi#1323.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { after } from "next/server"
import { decisionId, runDecision, type DecisionModelDefinition, type DecisionTransport } from "@miadi/stateloom-protocol"
import { TAKE_UP_REPOSITORIES, recordLines, takeUpItemsOf, takeUpValues, type TakeUpIssue, type TakeUpItem, type TakeUpWalk } from "@/lib/follow-up-take-up-values"
import { appendLog, landPortal, portalFile, readLog } from "@/lib/screenwalk-portal"
import { listRegistrations, type Landing } from "@/lib/screenwalk-registry"
import {
  SCREENWALK_FOLLOWUP_FILE,
  TAKE_UP_OUTCOMES,
  bornAtRegistration,
  followUpsOf,
  takeUpCounts,
  takeUpRead,
  type CapacityLabel,
  type CitableRegistration,
  type FollowUp,
  type FollowUpEvent,
  type PortalActor,
  type TakeUpOutcome,
  type TakeUpRuling,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"
import type { ScreenwalkRegistration } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

const DECISION = "take_up"
const TOGETHER = 4
const ISSUES_FRESH_MS = 60 * 60_000

interface State {
  /** `<walk>/<id>` of what is being read now. */
  reading: Set<string>
  /** Why the last run left a follow-up unread, by `<walk>/<id>`. */
  owed: Map<string, string>
  issues: { at: number; list: Promise<TakeUpIssue[]> } | null
  /** The last run's time: a run's id is made from its time to the millisecond, and four runs start together. */
  last: number
}
// One state for the whole server: a page and a route are bundled apart, and each would hold its own.
const holder = globalThis as typeof globalThis & { __miadiTakeUp?: State }
const state: State = (holder.__miadiTakeUp ??= { reading: new Set(), owed: new Map(), issues: null, last: 0 })

function modelFile(): string {
  return process.env.FOLLOW_UP_TAKE_UP_MODEL?.trim() || path.join(/* turbopackIgnore: true */ process.cwd(), "rispecs", "screenwalk-entry-door", "follow-up-take-up.dmdf.json")
}

function ledgerFile(): string {
  return process.env.FOLLOW_UP_TAKE_UP_LEDGER?.trim() || path.join(os.homedir(), ".miadi", "decisions", "follow-up-take-up.jsonl")
}

/** Why this server cannot ask the model, in words, or null when it can. Reads the setting, never its value. */
export function takeUpUnavailable(): string | null {
  if (!process.env.JEV_AI_API_KEY?.trim()) return "this server holds no key for the decision engine"
  if (!fs.existsSync(/* turbopackIgnore: true */ modelFile())) return "this server does not hold the model's document"
  return null
}

/** Whether the model reads this walk's follow-ups: the ones born with their registration. */
export function takeUpCovers(record: Pick<ScreenwalkRegistration, "registered">): boolean {
  return bornAtRegistration(record as unknown as CitableRegistration)
}

/**
 * What is being read now, and why the last run left some unread, as far as this server knows: a restart forgets it. Taken
 * once for a whole page, in the same turn as the log: a row that asked later could miss the answer and its end.
 */
export function takeUpNow(walk: string, ids: string[]): { reading: Set<string>; failed: Map<string, string> } {
  return {
    reading: new Set(ids.filter((id) => state.reading.has(`${walk}/${id}`))),
    failed: new Map(ids.flatMap((id) => { const why = state.owed.get(`${walk}/${id}`); return why ? [[id, why] as [string, string]] : [] })),
  }
}

/** What the model answered on a walk's follow-ups that wait for someone; null for a walk it does not read. */
export function takeUpStanding(found: Subject): { read: { outcome: TakeUpOutcome; n: number }[]; unread: number } | null {
  if (!takeUpCovers(found.record)) return null
  try {
    const waiting = followUpsOf(readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE))).filter((f) => ["candidate", "open", "reopened"].includes(f.state))
    const { read, unread } = takeUpCounts(waiting)
    return waiting.length ? { read, unread: unread.length } : null
  } catch {
    return null
  }
}

const words = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** One request to the decision engine, sent once: after a timeout the outcome is uncertain and may be charged already. */
function engine(binding: DecisionModelDefinition["binding"]): DecisionTransport {
  const url = `${(process.env.JEV_AI_BASE_URL?.trim() || "https://jev-ai.pro/api").replace(/\/+$/, "")}/v1/systemone`
  const timeout = typeof binding?.timeout_ms === "number" && binding.timeout_ms > 0 ? binding.timeout_ms : 60_000
  return async (request) => {
    const key = process.env.JEV_AI_API_KEY?.trim()
    if (!key) throw Object.assign(new Error("no key for the decision engine"), { sent: false })
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`the decision engine answered with an error (${res.status})`)
    const body = (await res.json()) as { answers?: Record<string, unknown>; model?: string; billing?: { run_id?: string; paid_input_tokens_used?: number } }
    const paid = Number(res.headers.get("x-jev-paid-input-tokens-used") ?? body.billing?.paid_input_tokens_used)
    return {
      answers: body.answers ?? null,
      model: body.model ?? null,
      run_id: res.headers.get("x-jev-run-id") ?? body.billing?.run_id ?? null,
      ...(Number.isFinite(paid) ? { paid_input_tokens: paid } : {}),
      sent: true,
    }
  }
}

async function issuesOf(repository: string, token: string): Promise<TakeUpIssue[]> {
  const [owner, name] = repository.split("/")
  const out: TakeUpIssue[] = []
  let cursor: string | null = null
  do {
    const res: Response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        query: "query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){issues(first:100,after:$after){nodes{number title state closedAt} pageInfo{hasNextPage endCursor}}}}",
        variables: { owner, name, after: cursor },
      }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for the issues of ${repository}`)
    type Page = { nodes: { number: number; title: string; state: string; closedAt: string | null }[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } }
    const page: Page | undefined = ((await res.json()) as { data?: { repository?: { issues?: Page } } }).data?.repository?.issues
    if (!page) throw new Error(`GitHub gave no issues for ${repository}`)
    for (const n of page.nodes) out.push({ ref: `${repository}#${n.number}`, state: n.state, closed: n.closedAt?.slice(0, 10) ?? "", title: n.title })
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
  } while (cursor)
  return out
}

/** The issues of the repositories an agent works in, read again after an hour. A failure is not kept. */
function issues(): Promise<TakeUpIssue[]> {
  if (state.issues && Date.now() - state.issues.at < ISSUES_FRESH_MS) return state.issues.list
  const token = process.env.MIADI_INQUIRY_GITHUB_TOKEN?.trim() || process.env.MIADI_FACTORY_GITHUB_TOKEN?.trim()
  if (!token) return Promise.reject(new Error("this server holds no GitHub token to read the issues with"))
  const list = Promise.all(TAKE_UP_REPOSITORIES.map((r) => issuesOf(r, token))).then((all) => all.flat())
  const kept = { at: Date.now(), list }
  state.issues = kept
  list.catch(() => {
    if (state.issues === kept) state.issues = null
  })
  return list
}

function toLedger(line: object): void {
  try {
    const file = ledgerFile()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, `${JSON.stringify(line)}\n`)
  } catch (error) {
    // The walk's own log holds the answer: a ledger that cannot be written loses the replay, not the answer.
    console.error("take-up ledger not written", { error: words(error) })
  }
}

export interface TakeUpRun {
  read: { id: string; outcome: TakeUpOutcome }[]
  unread: { id: string; why: string }[]
  landing?: Landing
}

type Subject = { file: string; record: ScreenwalkRegistration }

/** Ask the model about some of a walk's follow-ups, four at a time, and keep each answer as it comes. Never throws. */
export async function readTakeUp({ file, record }: Subject, ids: string[], ctx: { by: PortalActor; capacity: CapacityLabel }): Promise<TakeUpRun> {
  const walk = record.screenwalk
  const log = portalFile({ file }, SCREENWALK_FOLLOWUP_FILE)
  const run: TakeUpRun = { read: [], unread: [] }
  for (const id of ids) state.reading.add(`${walk}/${id}`)
  try {
    const missing = takeUpUnavailable()
    if (missing) throw new Error(missing)
    const document = fs.readFileSync(/* turbopackIgnore: true */ modelFile(), "utf8")
    const model = JSON.parse(document) as DecisionModelDefinition
    const records = await issues()
    const others = listRegistrations().flatMap((r) => takeUpItemsOf(r.record as unknown as TakeUpWalk))
    const queue = followUpsOf(readLog<FollowUpEvent>(log), walk).filter((f) => ids.includes(f.id))
    const one = async (f: FollowUp) => {
      try {
        state.last = Math.max(Date.now(), state.last + 1)
        const at = new Date(state.last).toISOString()
        const list = record.purposes.find((p) => p.id === f.source.purpose)
        const item: TakeUpItem = { walk, id: f.id, kind: list && (list.id === "unfinished" || list.purpose === "unfinished") ? "unfinished business" : "follow-up", label: f.text, owner: f.named_in_walk?.name ?? "no one named" }
        const values = takeUpValues(item, record as unknown as TakeUpWalk, records, others)
        const result = await runDecision(document, values, {
          transport: engine(model.binding),
          at,
          id: decisionId(model.settings.name, at),
          by: ctx.by.name,
          subject: `${walk}/${f.id}`,
        })
        const line = result.line
        if (line && !record.test) toLedger(line)
        const outcome = line?.outcomes[DECISION]
        if (!result.ok || !line || !(TAKE_UP_OUTCOMES as readonly unknown[]).includes(outcome)) throw new Error((result.refused ?? result.problems[0]?.message ?? "the model gave no answer").replace(/^the request `[^`]*` was not answered: /, ""))
        const rule = line.rule[DECISION] ?? null
        const logic = model.decisions?.find((d) => d.name === DECISION)?.logic
        const because = rule && logic?.kind === "table" ? logic.rules[rule - 1]?.when : undefined
        // Read, check and append with no await between them. A walk removed meanwhile has no log: the answer is refused.
        const event = takeUpRead(
          readLog<FollowUpEvent>(log),
          f.id,
          { outcome: outcome as TakeUpOutcome, rule, ...(because ? { because } : {}), records: recordLines(values.records), decision_id: line.id, model: { name: line.definition.name, version: line.definition.version ?? "unstated", sha256: line.definition.sha256 } },
          { at: new Date().toISOString(), by: ctx.by, capacity: ctx.capacity },
        )
        appendLog(log, [event])
        run.read.push({ id: f.id, outcome: outcome as TakeUpOutcome })
      } catch (error) {
        run.unread.push({ id: f.id, why: words(error) })
        state.owed.set(`${walk}/${f.id}`, words(error))
      } finally {
        state.reading.delete(`${walk}/${f.id}`)
      }
    }
    await Promise.all(Array.from({ length: TOGETHER }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) await one(f)
    }))
  } catch (error) {
    run.unread = ids.filter((id) => !run.read.some((r) => r.id === id)).map((id) => ({ id, why: words(error) }))
  } finally {
    for (const id of ids) state.reading.delete(`${walk}/${id}`)
  }
  for (const { id } of run.read) state.owed.delete(`${walk}/${id}`)
  if (run.unread.length) {
    for (const { id, why } of run.unread) state.owed.set(`${walk}/${id}`, why)
    console.error("take-up model: not every follow-up was read", { screenwalk: walk, unread: run.unread })
  }
  // A walk removed while the model read has nothing left to land.
  if (run.read.length && fs.existsSync(log)) run.landing = await landPortal([log], `screenwalk ${walk}: the take-up model read ${run.read.map((r) => r.id).join(", ")}`, 1323)
  return run
}

/**
 * After follow-ups were born: ask the model once the answer to the registration is sent. Safe from any route handler.
 * Says whether it was asked, for the door's own answer.
 */
export function scheduleTakeUp(subject: Subject, born: string[]): { asked: boolean; why?: string } | null {
  if (!born.length || !takeUpCovers(subject.record)) return null
  const why = takeUpUnavailable()
  if (why) return { asked: false, why }
  const walk = subject.record.screenwalk
  for (const id of born) state.reading.add(`${walk}/${id}`)
  try {
    const id = process.env.MIADI_FACTORY_PERSON?.trim()
    after(() =>
      readTakeUp(subject, born, {
        by: { kind: "agent", name: "Miadi Factory", ...(id ? { id } : {}) },
        capacity: { capacity: "The take-up model, asked when the walk's follow-ups were born", mandate_source: "jgwill/Miadi#1323" },
      }),
    )
    return { asked: true }
  } catch (error) {
    for (const f of born) state.reading.delete(`${walk}/${f}`)
    return { asked: false, why: words(error) }
  }
}

/** The words a door's answer carries for it. */
export function takeUpNotes(asked: ReturnType<typeof scheduleTakeUp>): string[] {
  if (!asked) return []
  return asked.asked
    ? ["The take-up model reads them now. Its answers show beside each on the walk's page, within a minute or so."]
    : [`The take-up model did not read them: ${asked.why}. Their rows say so. Once that is settled, it can be asked again from the walk's page.`]
}

/** A person's ruling, written beside the run it answers in the model's ledger. */
export function rulingToLedger(record: ScreenwalkRegistration, followup: string, ruling: Omit<TakeUpRuling, "at" | "by">, by: PortalActor, at: string): void {
  if (record.test) return
  toLedger({ kind: "ruling", decision_id: ruling.decision_id, decision: "ruling", outcome: ruling.outcome, decided_by: by.name, words: ruling.words, at, subject: `${record.screenwalk}/${followup}` })
}
