// An episode's threads.yaml edited as text, so the keeper's comments and hand-written lines stay
// as they are. Opening a thread, appending a beat and setting a state each touch only the lines
// they own. The caller parses the result before writing it. Ref: jgwill/Miadi#780 (Episode 560,
// desk-plot-threads-for-every-episode-261026.md, P1).

export const THREAD_STATES = ["emerging", "active", "resolved", "deferred", "blocked", "superseded"] as const
export type ThreadState = (typeof THREAD_STATES)[number]

/**
 * The factory's three domains (the words @miadi/llmops uses). A thread with no
 * domain reads as `engineering`, so the threads written before the field keep
 * their meaning (Episode 560, B2: a story's threads are `creative`).
 */
export const THREAD_DOMAINS = ["creative", "ceremony", "engineering"] as const
export type ThreadDomain = (typeof THREAD_DOMAINS)[number]
export const domainOf = (thread: { domain?: unknown }): ThreadDomain =>
  (THREAD_DOMAINS as readonly unknown[]).includes(thread.domain) ? (thread.domain as ThreadDomain) : "engineering"

export interface BeatInput {
  ref: string
  at: string
  by: string
  what: string
}

export interface ThreadInput {
  code: string
  thread: string
  wanted_result: string
  current_reality: string
  state: ThreadState
  opened_at: string
  domain?: ThreadDomain
  opened_by_beat?: string
  carried_by?: string
}

export class ThreadTextError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ThreadTextError"
  }
}

/** A YAML double-quoted scalar: JSON's string form is valid YAML. */
const q = (value: string) => JSON.stringify(value)

export function isThreadState(value: unknown): value is ThreadState {
  return typeof value === "string" && (THREAD_STATES as readonly string[]).includes(value)
}

export function beatLine(beat: BeatInput): string {
  return `      - { ref: ${q(beat.ref)}, at: ${q(beat.at)}, by: ${q(beat.by)}, what: ${q(beat.what)} }`
}

function codeOf(line: string): string | null {
  const m = /^  - code:\s*["']?([^"'\s#]+)["']?\s*(#.*)?$/.exec(line)
  return m ? m[1]! : null
}

/** The lines of one thread: from its `  - code:` line to the next thread or the end. */
function threadBlock(lines: string[], code: string): { start: number; end: number } {
  const start = lines.findIndex((line) => codeOf(line) === code)
  if (start < 0) throw new ThreadTextError(`No thread ${code} in this record.`)
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (codeOf(lines[i]!) !== null || /^\S/.test(lines[i]!)) {
      end = i
      break
    }
  }
  // Blank lines that close the block belong between threads, not to this one.
  while (end > start + 1 && lines[end - 1]!.trim() === "") end--
  return { start, end }
}

export function threadCodes(text: string): string[] {
  return text.split("\n").map(codeOf).filter((c): c is string => c !== null)
}

/** Append one beat to a thread's `beats:` list, after its last beat. */
export function appendBeat(text: string, code: string, beat: BeatInput): string {
  const lines = text.split("\n")
  const { start, end } = threadBlock(lines, code)
  const line = beatLine(beat)
  let beatsAt = -1
  for (let i = start + 1; i < end; i++) {
    if (/^    beats:\s*(\[\s*\])?\s*$/.test(lines[i]!)) {
      beatsAt = i
      break
    }
  }
  if (beatsAt < 0) {
    lines.splice(end, 0, "    beats:", line)
    return lines.join("\n")
  }
  if (/\[\s*\]/.test(lines[beatsAt]!)) {
    lines[beatsAt] = "    beats:"
    lines.splice(beatsAt + 1, 0, line)
    return lines.join("\n")
  }
  // The list goes on while lines are indented deeper than the thread's own keys.
  let insertAt = beatsAt + 1
  while (insertAt < end && /^ {6,}\S/.test(lines[insertAt]!)) insertAt++
  lines.splice(insertAt, 0, line)
  return lines.join("\n")
}

/** Set a thread's state, and replace its state_note (or remove it when no note is given). */
export function setState(text: string, code: string, state: ThreadState, note?: string): string {
  const lines = text.split("\n")
  const { start, end } = threadBlock(lines, code)
  let stateAt = -1
  for (let i = start + 1; i < end; i++) {
    if (/^    state:\s/.test(lines[i]!) || /^    state:\s*$/.test(lines[i]!)) {
      stateAt = i
      break
    }
  }
  if (stateAt < 0) throw new ThreadTextError(`Thread ${code} has no state line to change.`)
  lines[stateAt] = `    state: ${state}`
  // An old note may run over several lines (`state_note: >-` and its indented text).
  for (let i = start + 1; i < end; i++) {
    if (/^    state_note:/.test(lines[i]!)) {
      let to = i + 1
      while (to < end && /^ {6,}\S/.test(lines[to]!)) to++
      lines.splice(i, to - i)
      break
    }
  }
  const at = lines.findIndex((line, i) => i > start && /^    state: /.test(line))
  if (note && note.trim()) lines.splice(at + 1, 0, `    state_note: ${q(note.trim())}`)
  return lines.join("\n")
}

export function threadBlockText(thread: ThreadInput): string {
  const lines = [
    `  - code: ${thread.code}`,
    `    thread: ${q(thread.thread)}`,
    ...(thread.domain ? [`    domain: ${thread.domain}`] : []),
    `    wanted_result: ${q(thread.wanted_result)}`,
    `    current_reality: ${q(thread.current_reality)}`,
    `    state: ${thread.state}`,
    `    opened_at: ${q(thread.opened_at)}`,
  ]
  if (thread.opened_by_beat) lines.push(`    opened_by_beat: ${q(thread.opened_by_beat)}`)
  if (thread.carried_by) lines.push(`    carried_by: ${q(thread.carried_by)}`)
  lines.push("    beats: []")
  return lines.join("\n")
}

/** Open a thread: append its block, or start the record when the episode has none. */
export function openThread(text: string | null, record: { episode: string; keeper: string; openedBy: string }, thread: ThreadInput): string {
  if (text === null) {
    return [
      `# Plot threads of ${record.episode}.`,
      `#`,
      `# Started through the episode's threads door by ${record.openedBy}. The shape is Episode 120's`,
      `# threads.yaml: a thread names a wanted result, carries a state, and its beats each cite a record.`,
      ``,
      `episode: ${record.episode}`,
      `keeper: ${q(record.keeper)}`,
      `threads:`,
      threadBlockText(thread),
      ``,
    ].join("\n")
  }
  if (threadCodes(text).includes(thread.code)) throw new ThreadTextError(`Thread ${thread.code} is already in this record.`)
  if (!/^threads:\s*$/m.test(text)) throw new ThreadTextError("This record has no `threads:` list to add to.")
  return `${text.replace(/\s+$/, "")}\n\n${threadBlockText(thread)}\n`
}
