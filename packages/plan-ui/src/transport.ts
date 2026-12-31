import type { ActAsk, AnswerRequest, AskedAct, DialogKind, PlanRoom, RoomLine, SeatPlace } from "@miadi/plan-insight/reading"

/** One thing said in her seat, to her or by her. */
export interface TalkEntry { from: "person" | "miette"; at: string | null; text: string }

/** Why a door did not do it: the host's own sentence for the person, and its code. */
export class PlanRoomError extends Error {
  constructor(message: string, readonly code: string | null = null, readonly status = 0) {
    super(message)
    this.name = "PlanRoomError"
  }
}

/** Where the views read and write. What a host leaves out is not offered on the page. */
export interface PlanRoomTransport {
  list?(): Promise<RoomLine[]>
  room(id: string): Promise<PlanRoom>
  episodes?(id: string): Promise<{ path: string; number?: number }[]>
  answer?(id: string, request: AnswerRequest): Promise<{ kind: DialogKind; closed: boolean; recorded: boolean }>
  /** ask Miette to act toward the planning session */
  ask?(id: string, request: ActAsk): Promise<{ asked: AskedAct; heard: boolean }>
  conversation?(seat: SeatPlace): Promise<{ busy: boolean; entries: TalkEntry[] }>
  say?(seat: SeatPlace, words: string): Promise<void>
}

export interface HttpTransportOptions {
  /** the base of the plans' doors, such as `/api/plans` */
  plans: string
  /** the base of the doors of live sessions, such as `/api/tide`. Without it there is no conversation */
  tide?: string
  /** what a person whose sign-in is refused reads */
  denied?: string
  fetch?: typeof fetch
}

/** Lines a machine typed into her seat: they are not somebody's words to her. */
const NOT_A_PERSON = /^(?:Tide woke this session, and no person typed this line|<task-notification>|MIETTE WAKE\b|You are Miette in the plan insight seat\b|I asked you for something on this plan's page\.)/

/** The transport that speaks to a host's HTTP doors: `GET <plans>`, `GET <plans>/<id>`, `POST <plans>/<id>/answer` and `/acts`. */
export function httpPlanRoomTransport(options: HttpTransportOptions): PlanRoomTransport {
  const send = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const call = async <T>(url: string, body?: unknown): Promise<T> => {
    const r = await send(url, { credentials: "include", cache: "no-store", ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) })
    const data = (await r.json().catch(() => null)) as (T & { error?: string; message?: string; code?: string }) | null
    if (!r.ok || !data || data.error) {
      const said = data?.message ?? data?.error
      if (body === undefined && (r.status === 401 || r.status === 403)) throw new PlanRoomError(options.denied ?? "Your sign-in does not reach the plans of this host.", "denied", r.status)
      throw new PlanRoomError(said ?? `The host answered ${r.status}.`, data?.code ?? null, r.status)
    }
    return data
  }
  const one = (id: string) => `${options.plans}/${encodeURIComponent(id)}`
  const tide = options.tide
  return {
    list: async () => (await call<{ plans: RoomLine[] }>(options.plans)).plans,
    room: async (id) => (await call<{ room: PlanRoom }>(one(id))).room,
    episodes: async (id) => (await call<{ episodes: { path: string; number?: number }[] }>(`${one(id)}?episodes=1`)).episodes,
    answer: (id, request) => call(`${one(id)}/answer`, request),
    ask: (id, request) => call(`${one(id)}/acts`, request),
    ...(tide ? {
      conversation: async (seat: SeatPlace) => {
        const data = await call<{ agent?: { status?: string | null } | null; entries: { role: string; at?: string | null; text?: string }[] }>(`${tide}/transcript?pane=${encodeURIComponent(seat.pane ?? "")}&limit=60`)
        // What was written to her, and the last thing she says in each turn. What she says while she works, and her tool calls, stay in her own session.
        const entries: TalkEntry[] = []
        let turn = false
        for (const e of data.entries) {
          const text = e.text?.trim()
          if (!text || (e.role !== "agent" && e.role !== "human")) continue
          if (e.role === "human") {
            turn = false
            if (!NOT_A_PERSON.test(text)) entries.push({ from: "person", at: e.at ?? null, text: e.text ?? "" })
          } else {
            if (turn) entries.pop()
            entries.push({ from: "miette", at: e.at ?? null, text: e.text ?? "" })
            turn = true
          }
        }
        return { busy: data.agent?.status === "busy", entries }
      },
      // The session is named in each request, so words for her never reach another pane.
      say: async (seat: SeatPlace, words: string) => { await call(`${tide}/steer`, { pane: seat.pane, message: words, submit: true, expect_session: seat.tmux }) },
    } : {}),
  }
}
