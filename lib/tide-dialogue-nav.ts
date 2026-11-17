/* Moving through an agent's history inside the cockpit's pane: an index of what a
 * person sent and of each reply, a search over every entry, the names in a group of
 * tool calls and the time of an entry. The inspector draws them (components/tide/dialogue-nav.tsx);
 * the rules are here, React-free, so tests/tide-dialogue-nav.test.mjs asserts them.
 */

/** One entry of `/api/tide/transcript`, the fields this file reads. */
export interface NavEntry {
  role: "human" | "agent" | "tools" | "note"
  kind: string
  text: string
  at: string
  tools?: { name: string; brief: string; input?: string; result?: string }[]
}

/** A row of the history index: something a person sent, or a reply of the agent. */
export interface HistoryRow {
  /** The entry's index in the dialogue. */
  index: number
  /** prompt | queued | command (a person) or reply (the agent) */
  kind: string
  /** Its first line of words, at most ROW_WORDS characters. */
  words: string
  at: string
}

const ROW_WORDS = 90

/** A person's words without the harness's paste tags around a pasted brief. */
export function humanWords(text: string): string {
  return text.replace(/<\/?pasted_content[^>]*>/g, "").trim()
}

/** Words on one line: no paste tags, no heading marks at a line's start, no bold or underline marks. */
export function plainLine(text: string): string {
  return humanWords(text)
    .split("\n")
    .map(line => line.replace(/^\s*#{1,6}\s+/, ""))
    .join(" ")
    // A pair of ** or __ around words, at word edges: `mcp__a__b` and `__dirname` keep theirs.
    .replace(/(^|[\s(])(\*\*|__)(?=\S)(.+?)(?<=\S)\2(?=$|[\s).,:;!?])/g, "$1$3")
    .replace(/\s+/g, " ")
    .trim()
}

/** Every entry a person sent and every reply of the agent, oldest first: the history a reader moves through. */
export function dialogueIndex(entries: NavEntry[]): HistoryRow[] {
  const rows: HistoryRow[] = []
  entries.forEach((e, index) => {
    if (e.role !== "human" && e.role !== "agent") return
    const first = humanWords(e.text).split("\n").map(line => line.trim()).find(Boolean) ?? ""
    const line = plainLine(first)
    const words = line.length > ROW_WORDS ? `${line.slice(0, ROW_WORDS - 1)}…` : line
    rows.push({ index, kind: e.role === "agent" ? "reply" : e.kind, words, at: e.at })
  })
  return rows
}

/**
 * The indexes of the entries that hold `query`, case aside, oldest first. It reads
 * what the dialogue shows: a person's words without the paste tags, a call's
 * name as shown (short when briefed, whole in the verbatim view) and brief, and its
 * input and result when the verbatim reading brought them.
 */
export function searchDialogue(entries: NavEntry[], query: string): number[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: number[] = []
  entries.forEach((e, i) => {
    const text = e.role === "human" ? humanWords(e.text) : e.text
    // The verbatim view (a call with its input) shows the whole name, the briefed one the short name.
    const said = [text, ...(e.tools ?? []).flatMap(t => [t.input !== undefined ? t.name : toolShortName(t.name), t.brief, t.input ?? "", t.result ?? ""])]
    if (said.some(s => s.toLowerCase().includes(q))) hits.push(i)
  })
  return hits
}

/** `mcp__claude-in-chrome__navigate` is `navigate`; any other tool keeps its name. */
export function toolShortName(name: string): string {
  if (!name.startsWith("mcp__")) return name
  const parts = name.split("__")
  return parts[parts.length - 1] || name
}

/** "Bash ×2, Read": every tool of a group once, in the order it first ran, with its count. */
export function toolNamesLine(tools: { name: string }[]): string {
  const counts = new Map<string, number>()
  for (const t of tools) counts.set(t.name, (counts.get(t.name) ?? 0) + 1)
  return [...counts].map(([name, n]) => (n > 1 ? `${toolShortName(name)} ×${n}` : toolShortName(name))).join(", ")
}

const pad = (n: number) => String(n).padStart(2, "0")

/** "08:32" today, "15/11 23:05" on another day, in the reader's time zone. Null without a time. */
export function entryClock(at: string, now: Date = new Date()): string | null {
  if (!at) return null
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return null
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  return sameDay ? clock : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${clock}`
}
