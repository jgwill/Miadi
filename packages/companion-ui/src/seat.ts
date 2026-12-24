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
  episode?: { number?: number; title?: string; folder?: string; path?: string; conversation?: string; starts?: boolean }
  pane?: { pane_id?: string; command?: string } | null
  listener?: { state?: string }
  /**
   * The ceremony the seat takes its place in (ironsilk 0.9.140): the one named, else the episode's root ceremony.
   * Null when the episode has none, which the plan refuses.
   */
  ceremony?: { id: string; root?: boolean; named?: boolean; circle?: string } | null
  /**
   * Whether the seat is written among the ceremony's participants in its own name, and why when it is not. `as` is the
   * companion's name when it is another agent than the account its seat runs in (Orpheus).
   */
  participation?: { held: boolean; why?: string; as?: string } | null
  /** Why the plan does nothing, where its state alone does not say it. */
  refusal?: string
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
  /** Episode number or vessel folder name. A host that names a `ceremony` may leave it out: the ceremony knows its episode. */
  episode?: string
  /**
   * The ceremony the seat takes its place in, by its whole id. Absent: the episode's root ceremony. An episode with
   * no root ceremony is refused, and nothing opens on the episode alone (jgwill/Miadi#1197).
   */
  ceremony?: string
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

/**
 * The seats tide opens today (`SEATS` in ironsilk's `companion.py`). Mia's holds a participation in the ceremony.
 * Orpheus's holds one in its own name once the host names its node (`MIADI_ORPHEUS_PERSON`). Until then its plan says
 * that it takes none (`participation.why`).
 */
export const COMPANION_SEATS: readonly string[] = ["mia", "orpheus"]

/** A ceremony a seat can be opened in, as a host lists it for the opener. */
export interface CompanionCeremony {
  id: string
  /** What it is called where the opener stands, after "in": "the ceremony of 8 Dec". */
  name: string
  /** The episode's root ceremony, where a seat takes its place when none is chosen. */
  root?: boolean
  /** The episode it is held for, where the door stands in a circle that serves more than one. */
  episode?: string
}

/**
 * Where a companion can be opened from here: the ceremonies there are, and the host's own pages that open a new
 * circle or a new ceremony. The opener links to those pages and creates nothing itself.
 */
export interface CompanionPlaces {
  ceremonies: readonly CompanionCeremony[]
  /** The host's page that opens a new talking circle for the episode. */
  newCircleHref?: string
  /** The host's page that opens a new ceremony. */
  newCeremonyHref?: string
  /** Where the episode's Root Circle is opened, in its room: linked when the episode has no root ceremony. */
  roomHref?: string
}

export const LISTENING = "re-arm: already listening"

/** The plan of an episode with no root ceremony, when no ceremony was named: nothing opens. */
export const NO_ROOT_CEREMONY = "refused: the episode has no root ceremony"

/** Plan states in which pressing the button would do nothing. */
export const NOTHING_TO_RUN: readonly string[] = [
  LISTENING,
  "re-arm: another seat listens on this episode",
  "re-arm: pane runs something else",
  "archive refused: the seat still listens",
  NO_ROOT_CEREMONY,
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
  // A conversation of its own runs in its folder, inside the ceremony's.
  const folder = p.episode?.conversation ? "its conversation's folder, in the ceremony" : "the episode folder"
  switch (p.state) {
    case "create":
      return `Creates tmux session ${s} in ${folder}, starts ${who} with the ${plugin} plugin, arms ${listener} and sends the starter prompt.`
    case "create: resume the seat's last session":
      return `Creates tmux session ${s} in ${folder}, resumes ${who}'s last session there and arms ${listener}.`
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
    case NO_ROOT_CEREMONY:
      return `${sentence(p.refusal || "This episode has no root ceremony")} Nothing is opened.`
    default:
      return p.state ?? ""
  }
}

/** `it has none` → `It has none.` */
function sentence(text: string): string {
  const t = text.trim()
  return t ? `${t[0]!.toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}` : ""
}

/** Whether the seat takes part in the ceremony in its own name, in words. Null when there is nothing to say (Mia's does, as the account she signs with). */
export function sayParticipation(p: CompanionPlan): { held: boolean; said: string } | null {
  if (!p.participation || p.state === NO_ROOT_CEREMONY) return null
  const { held, why, as } = p.participation
  if (!held) return why ? { held, said: why } : null
  // A plan that does nothing puts nobody in the ceremony. The seat that already listens there is in it.
  if (!as || (p.state !== LISTENING && NOTHING_TO_RUN.includes(p.state ?? ""))) return null
  return { held, said: `${as} takes part under its own name.` }
}

/**
 * Where the seat takes its place, in words: "" when the plan names no ceremony (an older tide, or a refusal).
 * `here`: the ceremony the door stands in, which the words call "this ceremony".
 */
export function sayPlace(p: CompanionPlan, places: Pick<CompanionPlaces, "ceremonies"> = { ceremonies: [] }, here?: string): string {
  if (!p.ceremony) return ""
  const known = places.ceremonies.find((c) => c.id === p.ceremony!.id)?.name
  const which = p.ceremony.id === here ? `this ceremony${p.ceremony.root ? ", the episode's root" : ""}` : p.ceremony.root ? "the episode's root ceremony" : (known ?? `ceremony ${p.ceremony.id}`)
  const talk = p.episode?.starts ? " A new conversation starts there." : ""
  return `In ${which}.${talk}`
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
export const STARTS_AGENT: readonly string[] = ["create", "create: resume the seat's last session", "archive-then-create", "re-arm: relaunch with --resume", "re-arm: launch in the existing shell"]

/** "on Fable 5.2, in Code Mode", read from the plan's launch line; "" when it names neither. */
export function sayLaunch(plan: CompanionPlan, models: readonly CompanionModel[] = []): string {
  if (!plan.launch || !STARTS_AGENT.includes(plan.state ?? "")) return ""
  // The id ends at a space or at the `;` that unsets Code Mode after it.
  const id = /(?:^|\s)--model\s+([^\s;]+)/.exec(plan.launch)?.[1]
  const name = id ? (models.find((m) => m.id === id)?.name ?? id) : null
  const code = plan.launch.includes("CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1")
  return [name ? `on ${name}` : "", code ? "in Code Mode" : ""].filter(Boolean).join(", ")
}
