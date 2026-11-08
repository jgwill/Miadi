/**
 * The tide cockpit from the terminal, starting with an episode's companion
 * seat (jgwill/Miadi#714, in P4 of jgwill/Miadi#706).
 *
 * `POST /api/tide/companion` runs `tide companion open --format json`. Without
 * `run` it answers the plan; with `run` it carries the plan out and answers the
 * steps taken. The browser does what the cockpit's "Open Mia for this episode"
 * does (`components/tide/companion-opener.tsx`): it always shows the plan
 * first, and offers to run only the plan on screen, only when that plan would
 * act, and only once the person confirms it. Archiving the existing session is
 * the person's word, so it is a choice they make, and choosing it asks again.
 *
 * Opening a seat starts an agent with permissions bypassed in a tmux session,
 * on the app's host. The browser never types into that pane: the command does,
 * and it waits until the seat is idle.
 */

import { ApiError, type MiadiApi } from "./api.js"
import { clean, cleanLine } from "./text.js"

export interface CompanionPlan {
  state?: string
  session?: string
  launch?: string
  commands?: string[]
  starter_prompt?: string
  archive_name?: string | null
  episode?: { number?: number; title?: string; folder?: string }
  seat?: { key?: string }
  agent?: { state?: string; status?: string } | null
  listener?: { state?: string }
  run?: { steps?: Array<{ at: string; step: string }>; warnings?: string[] }
}

export interface CompanionAnswer {
  /** tide's exit: 0 done (or nothing to do), 3 done with warnings, 4 refused, 2 controller gate or an episode it cannot find (`error` says which). */
  exitCode?: number
  plan?: CompanionPlan | null
  message?: string
  error?: string
  /** The HTTP status, when it was not 200. */
  status?: number
}

/** The plans that do nothing, as the cockpit lists them: nothing is offered to run. */
export const NOTHING_TO_RUN: readonly string[] = [
  "re-arm: already listening",
  "re-arm: another seat listens on this episode",
  "re-arm: pane runs something else",
  "archive refused: the seat still listens",
]

/** A plan that would act: a state that is not a refusal or a no-op, and commands to carry out. */
export function planActs(answer: CompanionAnswer | undefined): boolean {
  const state = answer?.plan?.state
  if (!state || answer?.plan?.run) return false
  if (NOTHING_TO_RUN.includes(state) || state.startsWith("archive refused")) return false
  return (answer.plan?.commands?.length ?? 0) > 0
}

async function companion(api: MiadiApi, body: Record<string, unknown>, timeoutMs: number): Promise<CompanionAnswer> {
  try {
    return await api.post<CompanionAnswer>("/api/tide/companion", body, { timeoutMs })
  } catch (error) {
    // A refusal (409), tide's controller gate (423) and a bad episode (400) still answer in JSON.
    if (error instanceof ApiError && error.body && typeof error.body === "object") return { ...(error.body as CompanionAnswer), status: error.status }
    throw error
  }
}

/** The plan for an episode's companion seat. Acts on nothing. */
export function companionPlan(api: MiadiApi, episode: string, options: { archive?: boolean; seat?: string } = {}): Promise<CompanionAnswer> {
  return companion(api, { episode, archive: options.archive === true, ...(options.seat ? { seat: options.seat } : {}) }, 60_000)
}

/** Carry the plan out. Opening a seat waits for its prompt and its listener: up to seven minutes. */
export function runCompanion(api: MiadiApi, episode: string, options: { archive?: boolean; seat?: string } = {}): Promise<CompanionAnswer> {
  return companion(api, { episode, archive: options.archive === true, run: true, ...(options.seat ? { seat: options.seat } : {}) }, 450_000)
}

export interface PlanLine {
  text: string
  tone?: "state" | "meta" | "warn" | "error" | "step"
}

/** What the person reads before deciding: the session, the state, what would be done, or what was done. */
export function companionLines(answer: CompanionAnswer): PlanLine[] {
  const lines: PlanLine[] = []
  if (answer.error) lines.push({ text: cleanLine(answer.error), tone: "error" })
  if (answer.message) lines.push({ text: cleanLine(answer.message), tone: "error" })
  const plan = answer.plan
  if (!plan) return lines
  if (plan.session) lines.push({ text: `session: ${cleanLine(plan.session)}` })
  if (plan.state) {
    const listener = plan.listener?.state ? ` · listener: ${cleanLine(plan.listener.state)}` : ""
    // A listening seat reports its agent as `shell`, not idle (#714, F1).
    const agent = plan.agent?.status ? ` · agent: ${cleanLine(plan.agent.status)}` : ""
    lines.push({ text: `state: ${cleanLine(plan.state)}${listener}${agent}`, tone: "state" })
  }
  if (plan.archive_name) lines.push({ text: `archives the running session as ${cleanLine(plan.archive_name)}`, tone: "warn" })
  if (plan.run) {
    for (const step of plan.run.steps ?? []) lines.push({ text: `${cleanLine(step.at).slice(11, 19)} ${cleanLine(step.step)}`, tone: "step" })
    for (const warning of plan.run.warnings ?? []) lines.push({ text: `warning: ${cleanLine(warning)}`, tone: "warn" })
    if (plan.session) lines.push({ text: `tmux attach -t ${cleanLine(plan.session)}`, tone: "meta" })
    return lines
  }
  ;(plan.commands ?? []).forEach((command, index) => lines.push({ text: `${index + 1}. ${cleanLine(command)}` }))
  if (planActs(answer) && plan.starter_prompt) lines.push({ text: `starter prompt: ${clean(plan.starter_prompt).replace(/\s+/g, " ").trim()}`, tone: "meta" })
  return lines
}

/** One line for the status bar once the plan ran. */
export function ranMessage(answer: CompanionAnswer): string {
  const session = answer.plan?.session ? cleanLine(answer.plan.session) : "the seat"
  if (answer.exitCode === 0) return `Opened ${session}: tmux attach -t ${session}`
  if (answer.exitCode === 3) return `Opened ${session}, with warnings.`
  if (answer.exitCode === 4) return `tide refused: ${cleanLine(answer.plan?.state ?? answer.message ?? "see the plan")}`
  if (answer.exitCode === 2) return cleanLine(answer.error ?? "tide is not in controller mode on the app's host.")
  return cleanLine(answer.error ?? answer.message ?? `tide answered ${answer.exitCode ?? answer.status ?? "nothing"}`)
}
