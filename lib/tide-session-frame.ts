/* What a reader needs to know about a session before reading its conversation: its
 * state, what it is doing, what it waits on and the last question it asked
 * (jgwill/Miadi#1031). Read from the agent the runtime found in the pane and the
 * dialogue of its transcript (`/api/tide/transcript`), nothing else.
 *
 * React-free and fetch-free like lib/tide-pane-identity.ts, so the rules are
 * asserted directly (tests/tide-session-frame.test.mjs). The inspector draws the
 * frame above the conversation and the text door (`format=text`) prints it first.
 */

/** The agent `tide` resolved for a pane (runtime `pane_agents`). Every field is optional on the wire. */
export interface FrameAgent {
  kind?: string
  /** running | exited | lost */
  state?: string
  /** Claude Code's own word for a running session: busy | idle | shell. */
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

export interface SessionFrame {
  state: FrameState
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
}): SessionFrame {
  const { agent, entries } = input
  const human = lastOf(entries, (e) => e.role === "human" && e.kind !== "command")
  const base = {
    detail: null,
    doing: null,
    waitsOn: null,
    question: null,
    lastHuman: human ? { text: human.text, at: human.at } : null,
    since: epochMs(agent?.updated_at),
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
  // Claude Code writes the transcript 6 to 8 seconds after the first prompt: an agent known with
  // no transcript yet is starting, not missing (jgwill/Miadi#1113).
  if (!entries.length && input.error && /no transcript found/.test(input.error)) {
    return busy
      ? { ...base, state: "working", headline: "Working on its first prompt", detail: "no conversation written yet" }
      : { ...base, state: "your-turn", headline: "Waits for its first prompt", detail: "no conversation written yet" }
  }

  if (pending?.name === "AskUserQuestion") {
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
