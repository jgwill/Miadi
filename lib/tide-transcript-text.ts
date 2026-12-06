/* The text door of a pane's dialogue: `/api/tide/transcript?pane=<n>&format=text`
 * (jgwill/Miadi#1031). An agent reading a session (Iggy, a witness seat, a curl with
 * a person token) gets the frame first, then every entry in transcript order, and
 * with `verbatim=1` each tool call's whole input and result.
 *
 * React-free; tested in tests/tide-session-frame.test.mjs.
 */

import { sessionFrame, type FrameAgent, type FrameDraft, type FrameEntry } from "./tide-session-frame"

export interface TranscriptForText {
  target?: string
  pane_id?: string | null
  agent: FrameAgent | null
  transcript?: string | null
  total: number
  entries: FrameEntry[]
  error: string | null
}

const WHO: Record<string, string> = { prompt: "person", queued: "person, typed while it worked", command: "command" }

function stamp(ms: number | null): string {
  return ms === null ? "" : new Date(ms).toISOString()
}

/** The whole reading as plain text. Nothing is shortened: what the runtime returned is printed. */
export function dialogueText(
  data: TranscriptForText,
  opts: { verbatim?: boolean; drafts?: readonly FrameDraft[] | null; clock?: (iso: string) => string } = {},
): string {
  const frame = sessionFrame({ agent: data.agent, entries: data.entries, error: data.error, drafts: opts.drafts, clock: opts.clock })
  const head: string[] = [
    `pane: ${data.pane_id ?? data.target ?? "?"}`,
    `session: ${data.agent?.name || "?"}${data.agent?.session_id ? ` (${data.agent.session_id})` : ""}`,
    `state: ${frame.headline}${frame.since !== null ? ` · since ${stamp(frame.since)}` : ""}`,
  ]
  if (frame.content === "draft") {
    // What the pane holds when it is not an agent's session: a draft planning one (jgwill/Miadi#1120).
    head.push("holds: a draft, a session being planned")
    if (frame.detail) head.push(`draft: ${frame.detail}`)
    if (frame.opens) head.push(`opens: ${frame.opens}`)
  } else if (frame.detail) head.push(`why: ${frame.detail}`)
  if (frame.doing) head.push(`doing: ${frame.doing}`)
  if (frame.waitsOn) head.push(`waits on: ${frame.waitsOn}`)
  if (frame.question) head.push(`last question: ${frame.question}`)
  if (data.transcript) head.push(`transcript: ${data.transcript}`)
  head.push(
    `entries: ${data.entries.length < data.total ? `newest ${data.entries.length} of ${data.total}` : data.total}` +
      ` · ${opts.verbatim ? "verbatim: every tool input and result in full" : "tool calls briefed; add verbatim=1 for their inputs and results"}`,
  )
  if (data.error) head.push(`error: ${data.error}`)

  const blocks = data.entries.map((entry) => {
    const at = entry.at ? ` [${entry.at}]` : ""
    if (entry.role === "human") return `› ${WHO[entry.kind] ?? "person"}${at}\n${entry.text}`
    if (entry.role === "note") return `· summary of the conversation before a compaction${at}\n${entry.text}`
    if (entry.role === "agent") return `⏺ agent${at}\n${entry.text}`
    return (entry.tools ?? [])
      .map((tool) => {
        const state = tool.pending ? " (no result yet)" : tool.is_error ? " (error)" : ""
        const name = tool.script ? `${tool.name} #${tool.script}` : tool.name
        const lines = [`⎿ ${name}${tool.brief ? `: ${tool.brief}` : ""}${state}${at}`]
        if (opts.verbatim && tool.input) lines.push(tool.input)
        // A Code Mode script's calls, one line each (jgwill/Miadi#1113).
        for (const call of tool.calls ?? []) {
          const mark = call.pending ? " (no result yet)" : call.is_error ? " (error)" : ""
          lines.push(`  · ${call.name}${call.brief ? `: ${call.brief}` : ""}${mark}`)
        }
        if (opts.verbatim && typeof tool.result === "string") lines.push("── result ──", tool.result)
        return lines.join("\n")
      })
      .join("\n\n")
  })
  return `${head.join("\n")}\n\n${blocks.join("\n\n")}\n`
}
