/**
 * The agent subscriptions a person's accounts work with (jgwill/Miadi#850): Claude Code and Codex, how
 * much of each window is used and when it resets.
 *
 * Each account's own tide asks the programs of its account (`tide usage`, runtime/tide-runtime
 * `subscriptions.py`). This reads that answer from every account whose sessions resolve to the viewer
 * (lib/cockpit-accounts.ts): their own, and those they witness or hold full trust on. Accounts signed in
 * with one subscription share its limit, so a subscription is listed once with the accounts that use it.
 * Nothing is stored here, and the wheel keeps only who holds which account.
 */

import { execFile } from "node:child_process"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { accountRead } from "./account-door"
import { resolutionFor, type ListingSources } from "./cockpit-accounts"
import { sameTideAccount } from "./tide-account-rows"

export interface UsageWindow { name: string; used_percent: number; resets_at: string | null }
/** One subscription, and the accounts signed in with it. The use is the newest any of them read. */
export interface Subscription {
  program: string
  title: string
  windows: UsageWindow[]
  /** When its use was read. Null when no account could read it. */
  observed_at: string | null
  /** The last look got no answer: the use is what was read before. */
  stale?: true
  accounts: { address: string; owner?: string; own: boolean; plan?: string }[]
}
/** One account the viewer reaches, when there is something to say of it beside its subscriptions. */
export interface AccountNote {
  address: string
  owner?: string
  own: boolean
  /** The account did not answer at all. */
  unread?: true
  /** Its tide is older than `tide usage` (ironsilk 0.9.136): asking again changes nothing until it is updated. */
  older?: true
  /** Programs of the account that did not answer. */
  unread_programs?: string[]
  /** Programs that are there and signed out, with the command its holder runs. */
  connect?: { title: string; command: string }[]
  /** No agent program in the account. */
  none?: true
}
export interface SubscriptionsAnswer { subscriptions: Subscription[]; notes: AccountNote[] }

/** The stdout of `tide usage --json` as one account. `now` has its tide ask the programs again. */
export type UsageReader = (account: TideAccount, factory: boolean, now: boolean) => Promise<string>

const readUsage: UsageReader = (account, factory, now) =>
  factory
    ? new Promise((resolve, reject) => {
        execFile(process.env.TIDE_BIN?.trim() || "/usr/bin/tide", ["usage", ...(now ? ["--refresh"] : []), "--json"], { timeout: 90_000 }, (err, stdout) => (err ? reject(err) : resolve(stdout)))
      })
    : accountRead(account, { verb: "usage", ...(now ? { now } : {}) })

type Told = Record<string, unknown>
const text = (value: unknown) => (typeof value === "string" && value ? value : undefined)
const list = (value: unknown): Told[] => (Array.isArray(value) ? value.filter((v): v is Told => Boolean(v) && typeof v === "object") : [])
const instant = (value: unknown) => (text(value) && !Number.isNaN(Date.parse(value as string)) ? (value as string) : null)

const FRESH_MS = 60_000
/** Asking the programs starts them, so a person who asks again and again starts them once in this long. */
const ASKED_MS = 20_000
const reads = new Map<string, { at: number; now: boolean; told: Promise<Told[]> }>()

/** One read of an account serves every request of the next minute: its tide looks every quarter hour. */
function toldBy(account: TideAccount, factory: boolean, reader: UsageReader, now: boolean): Promise<Told[]> {
  const key = tideAccountAddress(account)
  const kept = reads.get(key)
  if (kept && Date.now() - kept.at < (now ? ASKED_MS : FRESH_MS) && (kept.now || !now)) return kept.told
  const told = reader(account, factory, now).then((out) => list((JSON.parse(out) as Told | null)?.subscriptions))
  reads.set(key, { at: Date.now(), now, told })
  told.catch(() => reads.delete(key))
  return told
}

/** Drops what was read before. For a suite. */
export const forgetUsage = () => reads.clear()

export async function subscriptionsFor(sources: ListingSources, reader: UsageReader = readUsage, now = false): Promise<SubscriptionsAnswer> {
  const resolution = await resolutionFor(sources)
  if (!resolution) return { subscriptions: [], notes: [] }
  const reached = [sources.factory, ...resolution.candidates].flatMap((account) => {
    const held = resolution.resolve({ account })
    if (!held.capability) return []
    const owner = resolution.nameOf(held.owner_id)
    return [{ account, who: { address: tideAccountAddress(account), ...(owner ? { owner } : {}), own: held.capability === "own" } }]
  })
  const answers = await Promise.all(reached.map(async ({ account, who }) => {
    const factory = sameTideAccount(account, sources.factory)
    if (!factory && !sources.reader.reach(account).reachable) return { who, told: null }
    try {
      return { who, told: await toldBy(account, factory, reader, now) }
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err)
      if (/No such command/.test(why)) return { who, told: null, older: true as const }
      console.error(`[subscriptions] ${who.address} was not read: ${why}`)
      return { who, told: null }
    }
  }))

  const byKey = new Map<string, Subscription>()
  const notes: AccountNote[] = []
  for (const { who, told, older } of answers) {
    if (!told) {
      notes.push({ ...who, ...(older ? { older } : { unread: true as const }) })
      continue
    }
    if (told.length === 0) notes.push({ ...who, none: true })
    const connect = told.flatMap((item) => (item.state === "signed-out" && text(item.connect) ? [{ title: text(item.title) ?? String(item.program), command: text(item.connect)! }] : []))
    if (connect.length) notes.push({ ...who, connect })
    const silent = told.filter((item) => item.state === "unread").map((item) => text(item.title) ?? String(item.program))
    if (silent.length) notes.push({ ...who, unread_programs: silent })
    for (const item of told) {
      if (item.state !== "signed-in") continue
      const program = text(item.program) ?? "agent"
      const key = `${program}|${text(item.shared_key) ?? who.address}`
      const read: Pick<Subscription, "windows" | "observed_at" | "stale"> = {
        windows: list(item.windows).flatMap((w) => (text(w.name) && typeof w.used_percent === "number" ? [{ name: w.name as string, used_percent: w.used_percent, resets_at: instant(w.resets_at) }] : [])),
        observed_at: instant(item.observed_at),
        ...(item.error ? { stale: true as const } : {}),
      }
      const account = { ...who, ...(text(item.plan) ? { plan: item.plan as string } : {}) }
      const held = byKey.get(key)
      if (!held) {
        byKey.set(key, { program, title: text(item.title) ?? program, ...read, accounts: [account] })
        continue
      }
      held.accounts.push(account)
      if (read.windows.length && Date.parse(read.observed_at ?? "") > (Date.parse(held.observed_at ?? "") || 0)) {
        delete held.stale
        Object.assign(held, read)
      }
    }
  }
  return { subscriptions: [...byKey.values()].sort((a, b) => a.title.localeCompare(b.title)), notes }
}
