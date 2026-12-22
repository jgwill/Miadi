/**
 * The Claude models this local account can start a seat on (jgwill/Miadi#1326).
 *
 * The candidates are `models.json`, beside the teams list (`teamsFile`), read at each use: a model
 * added to that file is offered with no release of this package (jgwill/Miadi#1338). The cockpit
 * reads the same file (lib/factory-models.ts).
 *
 * Two facts decide which of them the account can run, read where tide reads them:
 *
 *   the plan      tide's store of this account's subscriptions (`tide usage`, jgwill/Miadi#850):
 *                 `subscriptions.json` in MIADI_HOME, else ~/.miadi/navigator. Else Claude Code's own
 *                 cached account (~/.claude.json, oauthAccount.organizationType claude_pro is pro).
 *   the credits   the models a plan reaches only on usage credits, and whether this account can pay
 *                 with them: Claude Code's cached `tengu_usage_overage_included_models` and
 *                 `credits_can_pay`, the facts tide's `account_model` reads before it resumes a session
 *                 (runtime/tide-runtime/tide_runtime/launchers.py).
 *
 * On a Pro plan, Fable runs only on usage credits. A seat started on it by an account that cannot
 * pay with them stops at "Fable now runs on usage credits" before its first prompt, so such a model
 * is left out of the choices, and a `--model` that names it starts the seat on the account's default
 * instead, with a note. A plan that is not Pro or Free keeps every model: what it includes is not
 * known here. MIADI_TIDE_KEEP_MODEL=1 keeps every model, as it does for tide's resumes.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { teamsFile } from "./teams.js"

/**
 * What a seat is offered on a host with no models list: Claude Code's own aliases, each the latest
 * model of its family, so this never needs a version.
 */
export const CODE_MODE_MODELS = ["fable", "opus", "sonnet", "haiku"]

/** What scripts/fn_miadi.sh exported until 2026-12-22. A shell opened before then still carries it, and it is nobody's choice. */
const RETIRED_EXPORT = "claude-fable-5-2,claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5"

/** An id the list may hold: it ends on a command line a shell runs. The same rule as tide's and the cockpit's. */
const MODEL_ID = /^claude-[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface ModelsList {
  /** The list that was looked for, or null when this host has no teams list to look beside. */
  file: string | null
  models: string[]
  error?: "no models file" | "unreadable models file"
}

/** `models.json` beside the teams list: the ids a session may start on, the preferred one first. */
export function loadModels(env: NodeJS.ProcessEnv = process.env): ModelsList {
  const teams = teamsFile(env)
  if (!teams) return { file: null, models: [], error: "no models file" }
  const file = path.join(path.dirname(teams), "models.json")
  if (!fs.existsSync(file)) return { file, models: [], error: "no models file" }
  const listed = readJson(file)?.models
  const ids = (Array.isArray(listed) ? listed : []).map((item) => record(item).id).filter((id): id is string => typeof id === "string" && MODEL_ID.test(id))
  return ids.length ? { file, models: [...new Set(ids)] } : { file, models: [], error: "unreadable models file" }
}

/** What Claude Code assumes when its cache names no model on usage credits. */
const CREDIT_FAMILIES = ["Fable", "Mythos"]

/** The plans that reach the models on usage credits only through them. */
export const PLANS_ON_CREDITS = ["pro", "free"]

/** The fallback tide's resume uses, when the account has no default among the choices. */
export const MODEL_FALLBACK = "opus"

export interface AccountFacts {
  /** user@host, as tide's store names it. */
  account: string
  /** pro, max, team, enterprise, free; null when neither tide nor Claude Code says. */
  plan: string | null
  planFrom: "tide usage" | "claude code" | null
  /** When tide last asked Claude Code, from its store. */
  planAt: string | null
  /** The model families the plan reaches only on usage credits (fable, mythos). */
  creditsOnly: string[]
  /** Whether this account can pay with usage credits; null when Claude Code's cache does not say. */
  creditsCanPay: boolean | null
  /** MIADI_TIDE_KEEP_MODEL=1: every model is kept. */
  keep: boolean
}

export interface AccountModels extends AccountFacts {
  /** The candidates the account can start a seat on, in their order. */
  offered: string[]
  leftOut: { model: string; why: string }[]
  /** MIADI_CODE_MODE_MODEL when it is offered, else the first offered. */
  default: string | null
  /** Where the candidates come from, in words. */
  from: string
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"))
    return data && typeof data === "object" && !Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {})

function homeOf(env: NodeJS.ProcessEnv): string {
  return env.HOME?.trim() || os.homedir()
}

/** tide's store of this account's subscriptions (`get_config_dir` in tide_runtime/paths.py). */
export function subscriptionsFile(env: NodeJS.ProcessEnv = process.env): string {
  const home = homeOf(env)
  const override = env.MIADI_HOME?.trim()
  const dir = override ? path.resolve(override === "~" ? home : override.startsWith("~/") ? path.join(home, override.slice(2)) : override) : path.join(home, ".miadi", "navigator")
  return path.join(dir, "subscriptions.json")
}

/** Claude Code's cached account: CLAUDE_CONFIG_DIR/.claude.json when it is set, else ~/.claude.json. */
export function claudeStateFile(env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.CLAUDE_CONFIG_DIR?.trim()
  return dir ? path.join(dir, ".claude.json") : path.join(homeOf(env), ".claude.json")
}

/** What tide and Claude Code say about this account. */
export function readAccountFacts(env: NodeJS.ProcessEnv = process.env): AccountFacts {
  const store = readJson(subscriptionsFile(env))
  const state = readJson(claudeStateFile(env))
  const who = record(store?.account)
  const account = who.user && who.host ? `${who.user}@${who.host}` : `${env.USER || os.userInfo().username}@${os.hostname().split(".")[0]}`
  const claude = (Array.isArray(store?.subscriptions) ? store!.subscriptions : [])
    .map(record)
    .find((item) => item.program === "claude" && item.state === "signed-in")
  let plan: string | null = typeof claude?.plan === "string" && claude.plan.trim() ? claude.plan.trim().toLowerCase() : null
  let planFrom: AccountFacts["planFrom"] = plan ? "tide usage" : null
  const planAt = plan && typeof claude?.observed_at === "string" ? claude.observed_at : null
  if (!plan) {
    const kind = record(state?.oauthAccount).organizationType
    if (typeof kind === "string" && kind.trim()) {
      plan = kind.trim().toLowerCase().replace(/^claude_/, "")
      planFrom = "claude code"
    }
  }
  // As tide's account_model reads them: the feature flags first, then GrowthBook's.
  const flags = record(state?.cachedFeatureFlags ?? state?.cachedGrowthBookFeatures)
  const listed = Array.isArray(flags.tengu_usage_overage_included_models) ? flags.tengu_usage_overage_included_models : null
  const names = listed && listed.length ? listed : CREDIT_FAMILIES
  const creditsOnly = [...new Set(names.map((name) => String(name).trim().split(/\s+/)[0]!.toLowerCase()).filter(Boolean))]
  const pay = String(record(record(record(state?.cachedUsageUtilization).utilization).extra_usage).credits_can_pay ?? "").toLowerCase()
  const creditsCanPay = pay === "yes" || pay === "true" ? true : pay === "no" || pay === "false" ? false : null
  return { account, plan, planFrom, planAt, creditsOnly, creditsCanPay, keep: env.MIADI_TIDE_KEEP_MODEL === "1" }
}

/** Why this account cannot start a seat on `model`, or null when it can. */
export function modelRefusal(model: string, facts: AccountFacts): string | null {
  if (facts.keep || !model.trim()) return null
  const family = facts.creditsOnly.find((name) => model.toLowerCase().includes(name))
  if (!family || facts.creditsCanPay === true) return null
  // A known plan decides; with none known, Claude Code's own "cannot pay" does, as at tide's resume.
  const onCredits = facts.plan ? PLANS_ON_CREDITS.includes(facts.plan) : facts.creditsCanPay === false
  if (!onCredits) return null
  const name = family[0]!.toUpperCase() + family.slice(1)
  const plan = facts.plan ? `the ${facts.plan} plan` : "this plan"
  return facts.creditsCanPay === false
    ? `${plan} reaches ${name} only on usage credits, and this account cannot pay with them`
    : `${plan} reaches ${name} only on usage credits`
}

/** A comma list as words, empty ones dropped. */
function words(list: string | undefined): string[] {
  return (list ?? "").split(",").map((word) => word.trim()).filter(Boolean)
}

/** The candidates (MIADI_CODE_MODE_MODELS, else models.json, else CODE_MODE_MODELS) this account can start a seat on, and why the others are left out. */
export function accountModels(env: NodeJS.ProcessEnv = process.env, candidates?: string[], facts: AccountFacts = readAccountFacts(env)): AccountModels {
  const [list, from] = candidatesOf(env, candidates)
  const preferred = env.MIADI_CODE_MODE_MODEL?.trim() || list[0]!
  const offered: string[] = []
  const leftOut: AccountModels["leftOut"] = []
  for (const model of [...new Set(list)]) {
    const why = modelRefusal(model, facts)
    if (why) leftOut.push({ model, why })
    else offered.push(model)
  }
  const fallback = offered.includes(preferred) ? preferred : (offered[0] ?? null)
  return { ...facts, offered, leftOut, default: fallback, from }
}

function candidatesOf(env: NodeJS.ProcessEnv, given?: string[]): [string[], string] {
  if (given?.length) return [given, "the models named"]
  const own = env.MIADI_CODE_MODE_MODELS === RETIRED_EXPORT ? [] : words(env.MIADI_CODE_MODE_MODELS)
  if (own.length) return [own, "MIADI_CODE_MODE_MODELS"]
  const list = loadModels(env)
  if (list.models.length) return [list.models, list.file!]
  return [CODE_MODE_MODELS, `Claude Code's aliases (${list.error}${list.file ? `: ${list.file}` : ""})`]
}

/**
 * The model a new seat starts on: `model` itself, or, when this account cannot run it, the account's
 * default (MIADI_TIDE_MODEL_FALLBACK when set), with the note that says so.
 */
export function seatModel(model: string, env: NodeJS.ProcessEnv = process.env, facts: AccountFacts = readAccountFacts(env)): { model: string; note: string | null } {
  const why = modelRefusal(model, facts)
  if (!why) return { model, note: null }
  const instead = env.MIADI_TIDE_MODEL_FALLBACK?.trim() || accountModels(env, undefined, facts).default || MODEL_FALLBACK
  return { model: instead, note: `${model} -> ${instead}: ${why} (MIADI_TIDE_KEEP_MODEL=1 keeps it)` }
}

function when(iso: string | null): string {
  if (!iso) return "?"
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return "?"
  const two = (n: number) => String(n).padStart(2, "0")
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`
}

/** One line on the account: its plan, where that was read, and its usage credits. */
export function accountLine(found: AccountFacts): string {
  const plan = found.plan
    ? `Claude Code on the ${found.plan} plan (${found.planFrom === "tide usage" ? `tide usage, ${when(found.planAt)}` : "Claude Code's cache: tide usage has not looked"})`
    : "no plan known (tide usage has not looked, and Claude Code has no cached account)"
  const credits = found.creditsCanPay === true ? "it can pay with usage credits" : found.creditsCanPay === false ? "it cannot pay with usage credits" : "its usage credits are not known"
  return `${found.account}: ${plan}; ${credits}${found.keep ? "; MIADI_TIDE_KEEP_MODEL=1 keeps every model" : ""}`
}

/** What `mct models` prints for a person. */
export function formatAccountModels(found: AccountModels): string {
  const width = Math.max(0, ...found.offered.map((m) => m.length), ...found.leftOut.map((m) => m.model.length))
  const out = [accountLine(found), "A seat can start on:"]
  out.push(...(found.offered.length ? found.offered.map((model, i) => `  ${i + 1}) ${model.padEnd(width)}${model === found.default ? "  the default" : ""}`.trimEnd()) : ["  none of the candidates"]))
  if (found.leftOut.length) out.push("Left out:", ...found.leftOut.map((item) => `     ${item.model.padEnd(width)}  ${item.why}`))
  out.push(`The list: ${found.from}`)
  return `${out.join("\n")}\n`
}

/** What `mct models --shell` prints: key=value lines a shell reads without a JSON parser. */
export function shellAccountModels(found: AccountModels): string {
  const clean = (text: string) => text.replace(/[\r\n]+/g, " ")
  const note = found.leftOut.length ? `Left out: ${found.leftOut.map((item) => `${item.model} (${item.why})`).join("; ")}.` : ""
  return [
    `default=${found.default ?? ""}`,
    `offered=${found.offered.join(",")}`,
    `left_out=${found.leftOut.map((item) => item.model).join(",")}`,
    `plan=${found.plan ?? ""}`,
    `note=${clean(note)}`,
  ].join("\n") + "\n"
}

/** What `mct models --json` prints. */
export function jsonAccountModels(found: AccountModels): Record<string, unknown> {
  return {
    account: found.account,
    plan: found.plan,
    plan_from: found.planFrom,
    plan_at: found.planAt,
    credits_only: found.creditsOnly,
    credits_can_pay: found.creditsCanPay,
    keep: found.keep,
    offered: found.offered,
    left_out: found.leftOut,
    default: found.default,
    from: found.from,
  }
}
