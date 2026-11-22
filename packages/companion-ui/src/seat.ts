/**
 * Opening a companion seat, as data: the plan tide answers (`tide companion open
 * --format json`), the states it names, and the transport a host gives the opener.
 *
 * The opener never holds a URL. A host passes a transport: Miadi passes
 * `httpCompanionTransport("/api/tide/companion")`, a terminal host can call tide.
 * jgwill/Miadi#714 (the seat), jgwill/Miadi#737 (the seat as one capability).
 */

export type CompanionPlan = {
  /** The seat tide declares: its key, plugin and listener command. */
  seat?: { key?: string; plugin?: string; listener?: string; launcher?: string; session_pattern?: string }
  state?: string
  session?: string
  /** The line that starts the seat's agent: its launcher, model and Code Mode (jgwill/Miadi#1082). */
  launch?: string
  archive_name?: string | null
  commands?: string[]
  starter_prompt?: string
  episode?: { number?: number; title?: string; folder?: string; path?: string }
  pane?: { pane_id?: string; command?: string } | null
  listener?: { state?: string }
  executed?: boolean
  run?: { steps?: { at: string; step: string }[]; warnings?: string[]; pane_id?: string | null }
}

export type CompanionAnswer = {
  status?: number
  exitCode?: number
  plan?: CompanionPlan | null
  message?: string
  error?: string
}

export interface CompanionOpenRequest {
  /** Episode number or vessel folder name. */
  episode: string
  /** Seat key; tide's default is `mia`. */
  seat?: string
  /** The person's word to rename the existing session and open a new one. */
  archive?: boolean
  /** The model the seat's agent starts on; absent for the launcher's own (jgwill/Miadi#1082). */
  model?: string
  /** Start the seat's agent in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1). */
  codeMode?: boolean
  /** Act on the plan; without it the answer is the plan. */
  run?: boolean
}

/** A model a host offers the seat to start on: its id, written on the launch line, and its name. */
export interface CompanionModel {
  id: string
  name: string
}

/** How the opener reaches tide. A refusal is an answer with `status` and `error`, never a throw. */
export interface CompanionTransport {
  open(request: CompanionOpenRequest): Promise<CompanionAnswer>
}

/** A transport over an HTTP route that takes the request as its JSON body (Miadi's `/api/tide/companion`). */
export function httpCompanionTransport(url: string, init: { headers?: Record<string, string> } = {}): CompanionTransport {
  return {
    async open(request) {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
          body: JSON.stringify(request),
        })
        const a = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as CompanionAnswer
        return { ...a, status: r.status }
      } catch (err) {
        return { error: err instanceof Error ? err.message : String(err) }
      }
    },
  }
}

/** The seats tide opens today. */
export const COMPANION_SEATS: readonly string[] = ["mia"]

export const LISTENING = "re-arm: already listening"

/** Plan states in which pressing the button would do nothing. */
export const NOTHING_TO_RUN: readonly string[] = [
  LISTENING,
  "re-arm: another seat listens on this episode",
  "re-arm: pane runs something else",
  "archive refused: the seat still listens",
]

/** `mia` → `Mia`. */
export function seatLabel(seat: string): string {
  return seat ? seat[0]!.toUpperCase() + seat.slice(1) : seat
}

/** What the plan will do, in words. tide's own step list stays below it for the detail. */
export function sayPlan(p: CompanionPlan, seat = p.seat?.key ?? "mia"): string {
  const s = p.session ?? "the seat"
  const who = seatLabel(seat)
  const plugin = p.seat?.plugin ?? `${seat} companion`
  const listener = p.seat?.listener ?? "its listener"
  switch (p.state) {
    case "create":
      return `Creates tmux session ${s} in the episode folder, starts ${who} with the ${plugin} plugin, arms ${listener} and sends the starter prompt.`
    case "archive-then-create":
      return `Renames ${s} to ${p.archive_name ?? "an -arch- name"}, then creates a new ${s} with ${who} listening.`
    case LISTENING:
      return `${who} already listens on this episode in ${s}. Nothing to open.`
    case "re-arm: another seat listens on this episode":
      return `Another seat already listens on this episode. Nothing is done.`
    case "re-arm: start listener":
      return `${s} runs ${who} but the seat is not listening. Arms ${listener}.`
    case "re-arm: relaunch with --resume":
      return `${s} is a bare shell where ${who} ran before. Resumes that session there and arms ${listener}.`
    case "re-arm: launch in the existing shell":
      return `${s} is a bare shell. Starts ${who} there, arms ${listener} and sends the starter prompt.`
    case "re-arm: pane runs something else":
      return `${s} runs ${p.pane?.command ?? "something else"}, so nothing is done. Tick "archive" to rename it and open a new one.`
    case "archive refused: the seat still listens":
      return `${s} still listens, so it is not archived. Close it with /exit first.`
    default:
      return p.state ?? ""
  }
}

/** A refusal from the route, in words the person can act on. */
export function sayFault(a: CompanionAnswer): string {
  if (a.status === 401) return "Sign in at /me first, from the tailnet or with a writer token."
  return a.error ?? a.message ?? `HTTP ${a.status}`
}

/** The tmux session tide names for a seat: `episode-<N>-<seat>-companion`. */
export function companionSessionName(episodeNumber: number | string, seat = "mia"): string {
  return `episode-${episodeNumber}-${seat}-companion`
}

/** States in which tide starts the seat's agent, so its model and Code Mode apply. */
export const STARTS_AGENT: readonly string[] = ["create", "archive-then-create", "re-arm: relaunch with --resume", "re-arm: launch in the existing shell"]

/** "on Fable 5.2, in Code Mode", read from the plan's launch line; "" when it names neither. */
export function sayLaunch(plan: CompanionPlan, models: readonly CompanionModel[] = []): string {
  if (!plan.launch || !STARTS_AGENT.includes(plan.state ?? "")) return ""
  // The id ends at a space or at the `;` that unsets Code Mode after it.
  const id = /(?:^|\s)--model\s+([^\s;]+)/.exec(plan.launch)?.[1]
  const name = id ? (models.find((m) => m.id === id)?.name ?? id) : null
  const code = plan.launch.includes("CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1")
  return [name ? `on ${name}` : "", code ? "in Code Mode" : ""].filter(Boolean).join(", ")
}
