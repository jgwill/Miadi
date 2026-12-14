/* What a reader needs to know about a session before reading its conversation: its
 * state, what it is doing, what it waits on and the last question it asked
 * (jgwill/Miadi#1031). Read from the agent the runtime found in the pane and the
 * dialogue of its transcript (`/api/tide/transcript`), nothing else.
 *
 * React-free and fetch-free like lib/tide-pane-identity.ts, so the rules are
 * asserted directly (tests/tide-session-frame.test.mjs). The inspector draws the
 * frame above the conversation and the text door (`format=text`) prints it first.
 *
 * A pane holds content of more than one type (jgwill/Miadi#1120): an active session, an agent
 * running in it, or a draft, a session being planned at its shell prompt. The frame names which
 * (`content`), so a pane that holds a draft says what the draft is and what it leads to instead
 * of "No agent known yet". Further types add a value to FrameContent and a branch here.
 */

/** The agent `tide` resolved for a pane (runtime `pane_agents`). Every field is optional on the wire. */
export interface FrameAgent {
  kind?: string
  /** running | exited | lost */
  state?: string
  /** A running session's word: busy | idle | shell, from Claude Code's session file or a Codex rollout's last turn. */
  status?: string
  /** When `status` last changed: epoch milliseconds from Claude Code, seconds from a binding line. */
  updated_at?: number | null
  name?: string
  session_id?: string
}

export interface FrameTool {
  name: string
  brief: string
  /** No result yet: the call runs, or waits for the person (ironsilk ≥ 0.9.81). */
  pending?: boolean
  input?: string
  result?: string
  is_error?: boolean
  /** Code Mode: a REPL call's script number, 0 until its receipt is read (jgwill/Miadi#1113). */
  script?: number
  status?: string
  /** Code Mode: the calls the script made. */
  calls?: { name: string; brief: string; pending?: boolean; is_error?: boolean }[]
}

export interface FrameEntry {
  role: "human" | "agent" | "tools" | "note"
  kind: string
  text: string
  at: string
  tools?: FrameTool[]
}

export type FrameState =
  | "draft"
  | "draft-ready"
  | "draft-sent"
  | "draft-became"
  | "draft-unstarted"
  | "working"
  | "asks"
  | "approval"
  | "permission"
  | "your-turn"
  | "idle"
  | "shell"
  | "exited"
  | "lost"
  | "no-agent"

/** What the pane holds: an agent's session, or a draft that plans one (jgwill/Miadi#1120). */
export type FrameContent = "session" | "draft"

/** A draft a pane holds, as the cockpit has it (lib/tide-drafts.ts HostedDraft). */
export interface FrameDraft {
  id: string
  state: string
  kind?: string
  /** The session the draft became, once `tide.draft.started` landed. */
  became?: string
  version?: number
  target_session?: string | null
  send_at?: string | null
  scheduler?: string | null
  window_seconds?: number | null
  sent_at?: string | null
}

export interface SessionFrame {
  content: FrameContent
  state: FrameState
  /** The draft the frame states, when the pane holds one. */
  draftId?: string | null
  /** The session the frame leads to: the one a draft became, or the one it was sent to. */
  opens?: string | null
  /** The session the headline names, so the strip can cut it at its start, where it differs from its siblings. */
  names?: string | null
  /** One line, the state in words. */
  headline: string
  /** Why, when the headline alone would leave it open: the runtime's reason for no agent. */
  detail: string | null
  /** The tool call under way, while the agent works or waits on a permission for it. */
  doing: string | null
  /** What the session waits on, said as what the person can give. */
  waitsOn: string | null
  /** The last question the agent asked: a question tool's text, or the last question in its last reply. */
  question: string | null
  /** The last thing a person typed to the agent. */
  lastHuman: { text: string; at: string } | null
  /** Since when the agent has been in this status, epoch milliseconds, when known. */
  since: number | null
}

const QUESTION_MAX = 400

/** A binding line stamps seconds, Claude Code stamps milliseconds. */
export function epochMs(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null
  return value < 1e12 ? Math.round(value * 1000) : value
}

/**
 * `Bash: Run the tests`, or the tool's name alone. A Code Mode script is named with its number
 * and followed by the last call it made: `REPL #4: Read the capture · Bash: ls`.
 */
export function toolLine(tool: FrameTool): string {
  const name = tool.script ? `${tool.name} #${tool.script}` : tool.name
  const line = tool.brief ? `${name}: ${tool.brief}` : name
  const call = tool.calls?.length ? tool.calls[tool.calls.length - 1] : null
  if (!call) return line
  // One name per surface: an MCP call is named as the dialogue names it (critic U13).
  const callName = call.name.startsWith("mcp__") ? call.name.split("__").pop() || call.name : call.name
  return `${line} · ${call.brief ? `${callName}: ${call.brief}` : callName}`
}

/**
 * The last question in a reply: the last line holding a `?`, cut back to the start
 * of its sentence and forward to its last `?`. Null when the reply asks nothing.
 */
export function lastQuestion(text: string): string | null {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean)
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]
    const end = line.lastIndexOf("?")
    if (end < 0) continue
    // A `?` inside a URL or code is not a question.
    const head = line.slice(0, end + 1)
    if (/https?:\/\/\S*\?$/.test(head) || /`[^`]*\?$/.test(head)) continue
    const starts = [...head.slice(0, -1).matchAll(/[.!?:]\s+(?=\S)/g)].map((m) => (m.index ?? 0) + m[0].length)
    const start = starts.length ? starts[starts.length - 1] : 0
    const sentence = head.slice(start).replace(/^[-*>\d.)\s]+/, "").replace(/\*\*/g, "").trim()
    if (!sentence) continue
    return sentence.length <= QUESTION_MAX ? sentence : `…${sentence.slice(sentence.length - QUESTION_MAX + 1)}`
  }
  return null
}

function lastOf<T>(items: T[], keep: (item: T) => boolean): T | null {
  for (let i = items.length - 1; i >= 0; i--) if (keep(items[i])) return items[i]
  return null
}

/**
 * The newest Code Mode script that still runs, in any entry, with when it was dispatched: its
 * receipt was read (`script` > 0) and its output has not arrived. The turn that dispatched it may
 * have ended, and later entries may follow it (jgwill/Miadi#1119).
 */
export function runningScript(entries: FrameEntry[]): { tool: FrameTool; at: string } | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]
    if (entry.role !== "tools") continue
    const tool = lastOf(entry.tools ?? [], (t) => !!t.pending && (t.script ?? 0) > 0)
    if (tool) return { tool, at: entry.at }
  }
  return null
}

const DRAFT_WORDS: Record<string, string> = {
  typing: "being written",
  parked: "parked",
  restored: "restored",
  restoring: "being restored",
  ready: "ready",
}

/** "1 h 30 min" for a ready draft's window (lib/tide-drafts.ts windowWords, kept import-free here). */
function windowSpan(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return ""
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ") || `${Math.round(seconds)} s`
}

/** The moment a ready draft sends, in the reader's clock: "19:30". */
function clockOf(iso: string): string {
  const at = new Date(iso)
  return Number.isFinite(at.getTime()) ? at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : iso
}

/**
 * The frame of a pane that holds a draft and runs no agent (jgwill/Miadi#1120): one headline and
 * one line, never the three-line absent-agent block. A sent draft comes first (its session is
 * starting), then the draft being written, then the session a draft became. A draft given back
 * parked by `tide.draft.unstarted` while the session it named is open is a mismatch to resolve.
 */
export function draftFrame(
  drafts: readonly FrameDraft[],
  opts: { liveSessions?: ReadonlySet<string> | null; clock?: (iso: string) => string } = {},
): Omit<SessionFrame, "lastHuman" | "since" | "doing" | "waitsOn" | "question"> | null {
  const clock = opts.clock ?? clockOf
  const sent = drafts.find((d) => d.state === "launching")
  if (sent) {
    const to = sent.target_session ?? null
    return {
      content: "draft", state: "draft-sent", draftId: sent.id, opens: to, names: to,
      headline: to ? `Draft sent: session ${to} starting` : "Draft sent: its session is starting",
      detail: `waits for an agent to run in it${sent.sent_at ? ` · sent ${clock(sent.sent_at)}` : ""}`,
    }
  }
  const unstarted = drafts.find((d) => !d.became && d.state === "parked" && d.sent_at && d.target_session && opts.liveSessions?.has(d.target_session))
  if (unstarted) {
    return {
      content: "draft", state: "draft-unstarted", draftId: unstarted.id, opens: unstarted.target_session ?? null, names: unstarted.target_session ?? null,
      headline: `Sent, but no agent was found in ${unstarted.target_session}`,
      detail: "the draft is parked again while its session is open · open the session to see what started",
    }
  }
  const held = drafts.find((d) => !d.became && d.state in DRAFT_WORDS)
  if (held) {
    const to = held.target_session ?? null
    const version = typeof held.version === "number" && held.version > 0 ? ` · v${held.version}` : ""
    const ready = held.state !== "ready"
      ? "not flagged ready"
      : held.scheduler === "judged"
        ? "sends when judged"
        : held.send_at
          ? `sends at ${clock(held.send_at)}${windowSpan(held.window_seconds) ? ` · within ${windowSpan(held.window_seconds)}` : ""}`
          : "flagged ready"
    return {
      content: "draft", state: held.state === "ready" ? "draft-ready" : "draft", draftId: held.id, opens: null, names: to,
      headline: to ? `Plans session ${to}` : "Plans a session",
      detail: `draft ${DRAFT_WORDS[held.state]}${version} · ${ready}`,
    }
  }
  const became = drafts.find((d) => d.became)
  if (became) {
    return {
      content: "draft", state: "draft-became", draftId: became.id, opens: became.became ?? null, names: became.became ?? null,
      headline: `Draft became session ${became.became}`,
      detail: null,
    }
  }
  return null
}

/** The calls that ask the person a question: Claude Code's, and Codex's (jgwill/Miadi#1194). */
const ASK_TOOLS = new Set(["AskUserQuestion", "request_user_input", "request_user_input_async"])

/**
 * The frame of one session. `error` is the runtime's reason when it found no
 * dialogue ("no agent session is known for this pane"); `screenBusy` is the
 * screen's own signal (lib/tide-agent-activity.ts `isAgentBusy`), used when the
 * agent's status is not known.
 */
export function sessionFrame(input: {
  agent: FrameAgent | null
  entries: FrameEntry[]
  error?: string | null
  screenBusy?: boolean
  /** The drafts the pane's session holds, and the ones written there that became a session (jgwill/Miadi#1120). */
  drafts?: readonly FrameDraft[] | null
  /** The tmux sessions the cockpit lists: a sent draft's session that is open. */
  liveSessions?: ReadonlySet<string> | null
  clock?: (iso: string) => string
}): SessionFrame {
  const { agent, entries } = input
  const human = lastOf(entries, (e) => e.role === "human" && e.kind !== "command")
  const base = {
    content: "session" as FrameContent,
    detail: null,
    doing: null,
    waitsOn: null,
    question: null,
    lastHuman: human ? { text: human.text, at: human.at } : null,
    since: epochMs(agent?.updated_at),
  }

  // No agent runs in the pane: what it holds may be a draft, a session being planned.
  if (!agent || agent.state === "exited") {
    const planned = input.drafts?.length ? draftFrame(input.drafts, { liveSessions: input.liveSessions, clock: input.clock }) : null
    if (planned) return { ...base, ...planned, since: null }
  }
  if (!agent) {
    // Short, so a phone shows all of it (critic U9); the reason is its own line.
    return {
      ...base,
      state: "no-agent",
      headline: "No agent known yet",
      detail: input.error ? input.error.replace(/^no agent session is known for this pane$/, "a shell, or an agent still starting") : null,
    }
  }
  if (agent.state === "exited") return { ...base, state: "exited", headline: "The agent exited" }
  if (agent.state === "lost") return { ...base, state: "lost", headline: "The agent is gone: it did not end its session" }

  const last = entries.length ? entries[entries.length - 1] : null
  const pending = last?.role === "tools" ? lastOf(last.tools ?? [], (t) => !!t.pending) : null
  const busy = agent.status ? agent.status === "busy" : !!input.screenBusy
  // Claude Code writes the transcript 6 to 8 seconds after the first prompt, Codex its rollout at
  // the first prompt: an agent known with no transcript yet is starting, not missing
  // (jgwill/Miadi#1113, jgwill/Miadi#1194).
  if (!entries.length && input.error && /no transcript found/.test(input.error)) {
    return busy
      ? { ...base, state: "working", headline: "Working on its first prompt", detail: "no conversation written yet" }
      : { ...base, state: "your-turn", headline: "Waits for its first prompt", detail: "no conversation written yet" }
  }

  if (pending && ASK_TOOLS.has(pending.name)) {
    return { ...base, state: "asks", headline: "Asks you a question", waitsOn: "your answer", question: pending.brief || null }
  }
  if (pending?.name === "ExitPlanMode") {
    return { ...base, state: "approval", headline: "Waits for your approval of its plan", waitsOn: "your approval of the plan", question: pending.brief ? `Approve the plan: ${pending.brief}?` : null }
  }
  // A REPL call with no receipt yet, while the agent is idle, waits at a permission prompt.
  if (pending && !pending.script && !busy) {
    return { ...base, state: "permission", headline: `Waits for permission to run ${pending.name}`, doing: toolLine(pending), waitsOn: `your permission for ${pending.name}` }
  }
  // A dispatched script runs on while the agent waits for its output or ends its turn: it is not
  // waiting for a permission (jgwill/Miadi#1113), and the turn's end is not an answer, whichever
  // entry is last (jgwill/Miadi#1119). Since: when it was dispatched.
  const running = runningScript(entries)
  if (running && !busy) {
    const at = Date.parse(running.at)
    return { ...base, state: "working", headline: "Its script runs", doing: toolLine(running.tool), since: Number.isFinite(at) ? at : base.since }
  }
  if (busy) {
    const tool = pending ?? (last?.role === "tools" ? (last.tools ?? [])[(last.tools ?? []).length - 1] ?? null : null)
    return { ...base, state: "working", headline: "Working", doing: tool ? toolLine(tool) : null }
  }
  if (agent.status === "shell") return { ...base, state: "shell", headline: "Runs a shell command" }
  if (last?.role === "agent") {
    return { ...base, state: "your-turn", headline: "Answered, waits for you", waitsOn: "your reply", question: lastQuestion(last.text) }
  }
  return { ...base, state: "idle", headline: "Idle" }
}

/** The word a pane card shows for its agent, from the context snapshot alone. Null for a pane with no agent. */
export function agentStateWord(agent: FrameAgent | null | undefined): { word: string; tone: "work" | "wait" | "gone" | "quiet" } | null {
  if (!agent) return null
  if (agent.state === "exited") return { word: "exited", tone: "gone" }
  if (agent.state === "lost") return { word: "lost", tone: "gone" }
  if (agent.status === "busy") return { word: "working", tone: "work" }
  if (agent.status === "idle") return { word: "idle", tone: "wait" }
  if (agent.status === "shell") return { word: "shell", tone: "work" }
  return { word: agent.kind ?? "agent", tone: "quiet" }
}
