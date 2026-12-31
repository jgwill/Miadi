/**
 * A plan an agent presented, Miette's reading of it, and a person's answer to both, for /plans.
 *
 * Miette files her reading beside the plan (jgwill/miadi-orchestration-kit, claude/miette-plan-insight)
 * and until this page a person met it only by attaching her tmux seat. Guillaume, 2026-12-31: "Do we
 * have something in the factory's app that can feed on that perspective and that we can interact with
 * in any user experience other than attaching the tmux ?"
 *
 * Pure and React-free: this reads the reading's markdown and the plan dialog's screen, and writes the
 * answer. lib/plan-room-server.ts touches the disk and tmux.
 */

export type Recommendation = "accept" | "revise"

/** One change Miette asks for: the code she gave it, its title, and what she wrote under it. */
export interface ReadingChange {
  code: string
  title: string
  body: string
}

export interface PlanReading {
  title: string | null
  recommendation: Recommendation | null
  /** her one line of reason, beside the verb */
  reason: string | null
  changes: ReadingChange[]
  /** codes she asked for in an earlier reading and takes back in this one */
  withdrawn: string[]
}

const heading = (line: string) => /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
/** Markdown marks out of a line that is shown as plain words. */
export const plainWords = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim()

export function planTitle(markdown: string): string | null {
  for (const line of markdown.split("\n")) {
    const h = heading(line)
    if (h) return plainWords(h[2]).replace(/^(?:🧠|🌸)\s*/u, "") || null
  }
  return null
}

/** The one name of a plan on every page: its own title, else what Miette's reading is about, else its first words. */
export function roomTitle(plan: string | null, reading: string | null, id: string): string {
  const own = plan && planTitle(plan)
  if (own) return own
  const about = (reading && planTitle(reading))?.replace(/^Miette(?:['’]s (?:plan )?insight)?\s*(?::|on\b)\s*/i, "")
  if (about) return about[0].toUpperCase() + about.slice(1)
  const first = plan?.replace(/<!--[\s\S]*?-->/g, "").split("\n").map((l) => plainWords(l.replace(/^\s*(?:[-*+>]|\d+[.)])\s+/, ""))).find((l) => /\w/.test(l))
  return !first ? id : first.length > 90 ? `${first.slice(0, 90).replace(/\s+\S*$/, "")}…` : first
}

/** Her box with one more change named in it. What the person typed there stays. */
export function askAbout(typed: string, c: ReadingChange): string {
  const about = `About ${c.code} (${c.title}): `
  if (typed.includes(about.trim())) return typed
  const bare = /^About [^\n]*\): *$/.test(typed)
  return bare || !typed.trim() ? about : `${typed.trimEnd()}\n${about}`
}

/** The plan without its first heading, for a page that already shows it as its own title. */
export function withoutTitle(markdown: string): string {
  const lines = markdown.split("\n")
  const at = lines.findIndex((l) => l.trim())
  return at >= 0 && /^#\s/.test(lines[at]) ? lines.slice(at + 1).join("\n") : markdown
}

/** The lines of each section under a level-2 heading, with the heading's own words. */
function sections(markdown: string): { title: string; lines: string[] }[] {
  const out: { title: string; lines: string[] }[] = [{ title: "", lines: [] }]
  let fenced = false
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    const h = fenced ? null : heading(line)
    if (h && h[1].length <= 2) out.push({ title: h[2], lines: [] })
    else out[out.length - 1].lines.push(line)
  }
  return out
}

const CODE = "[A-Z]{1,3}\\d{1,2}"
/** Her three shapes: "### V1. Title", "- **V1.** words" (or "- V1. words"), and "1. words". */
const AS_HEADING = new RegExp(`^#{3,6}\\s+\\**(${CODE})\\**\\s*[.:]\\**\\s*(.*)$`)
const AS_BULLET = new RegExp(`^[-*]\\s+\\**(${CODE})\\**\\s*[.:]\\**\\s*(.*)$`)
const AS_NUMBER = /^(\d{1,2})\.\s+(.*)$/

/** A bullet has no title of its own: its first sentence stands as one, and nothing is dropped. */
function titled(code: string, words: string): ReadingChange {
  const text = words.trim()
  const first = /^(.{12,160}?[.:?!])(?:\s|$)/.exec(text.replace(/\n/g, " "))
  return { code, title: plainWords(first?.[1] ?? text.split("\n")[0]), body: text }
}

function changesIn(lines: string[]): ReadingChange[] {
  for (const shape of [AS_HEADING, AS_BULLET, AS_NUMBER]) {
    const found: { code: string; first: string; rest: string[] }[] = []
    let open = false
    for (const line of lines) {
      const m = shape.exec(line)
      if (m) {
        found.push({ code: m[1], first: m[2], rest: [] })
        open = true
        continue
      }
      if (!open) continue
      // A list item ends at a line that is neither blank nor indented; a heading's body at the next heading.
      const ends = shape === AS_HEADING ? /^#{1,6}\s/.test(line) : /^\S/.test(line)
      if (ends) open = false
      else found[found.length - 1].rest.push(line)
    }
    if (!found.length) continue
    return found.map((f) => {
      const rest = f.rest.map((l) => (shape === AS_HEADING ? l : l.replace(/^\s{1,4}/, ""))).join("\n").trim()
      if (shape !== AS_HEADING) return titled(f.code, rest ? `${f.first}\n${rest}` : f.first)
      // The paragraph that closes her list ("**Reason**: …") belongs to the whole, not to the last change.
      return { code: f.code, title: plainWords(f.first), body: rest.split(/\n\s*\n(?=\*\*Reason|🌸)/u)[0].trim() }
    })
  }
  return []
}

export function readReading(markdown: string): PlanReading {
  const all = sections(markdown)
  const line = markdown.split("\n").find((l) => /^\**\s*(?:##\s*)?Recommendation\s*:/i.test(l.replace(/^#+\s*/, "")))
  const own = all.find((s) => /^Recommendation\b/i.test(s.title))
  const said = line ? plainWords(line.replace(/^#+\s*/, "")).replace(/^Recommendation\s*:\s*/i, "") : plainWords(own?.lines.find((l) => l.trim()) ?? "")
  const verb = /^\W*(accept|revise)\b/i.exec(said)?.[1]?.toLowerCase() as Recommendation | undefined
  const reason = said.replace(/^\W*(?:accept|revise)\b[\s.,:;]*/i, "").trim()
  // "The five changes", "The changes", "Changes asked for": a section of their own, else the recommendation's.
  const asked = all.find((s) => /^(?:the\s+)?(?:\S+\s+)?changes?\b/i.test(plainWords(s.title))) ?? own
  const found = asked ? changesIn(asked.lines) : []
  const takenBack = (c: ReadingChange) => /^withdrawn\b/i.test(c.title)
  return {
    title: planTitle(markdown),
    recommendation: verb ?? null,
    reason: reason ? reason.charAt(0).toUpperCase() + reason.slice(1) : null,
    changes: found.filter((c) => !takenBack(c)),
    withdrawn: found.filter(takenBack).map((c) => c.code),
  }
}

/** The codes a plan gives its own parts ("### C2.", "1. **A3.**"), so a change that names one can lead there. */
export function planPlaces(plan: string): string[] {
  const found = new Set<string>()
  for (const line of plan.split("\n")) {
    const m = /^\s*(?:#{2,6}\s+|(?:[-*]|\d+\.)\s+)?\**([A-Z]{1,3}\d{1,2})\**[.:)]/.exec(line)
    if (m) found.add(m[1])
  }
  return [...found]
}

/** The parts of the plan one change is about, in the order she names them. */
export function placesOf(change: ReadingChange, places: readonly string[]): string[] {
  const named = `${change.title}\n${change.body}`.match(/\b[A-Z]{1,3}\d{1,2}\b/g) ?? []
  return [...new Set(named)].filter((code) => places.includes(code) && code !== change.code)
}

// ── the plan dialog, as Claude Code draws it ────────────────────────────────

export type DialogKind = "change" | "approve_each" | "approve_all"

export interface DialogOption {
  n: number
  text: string
  /** change: takes words · approve_each: asks before each edit · approve_all: the agent then acts without asking */
  kind: DialogKind
  selected: boolean
}

export interface PlanDialog {
  options: DialogOption[]
  /** the plan file the dialog names at its foot */
  plan_file: string | null
  /** words already typed in the box that takes them: somebody is answering there */
  typed: string | null
}

const ASKS = /Would you like to proceed\?/
const CHANGE_BOX = /^Tell Claude what to change/i
const BOX_FOOT = /shift\+tab to approve with this feedback/i

/** The dialog on a pane's screen, or null when the screen shows none. */
export function parsePlanDialog(screen: string): PlanDialog | null {
  const lines = screen.split("\n")
  let at = -1
  lines.forEach((l, i) => { if (ASKS.test(l)) at = i })
  if (at < 0) return null
  const options: DialogOption[] = []
  let plan_file: string | null = null
  let box = -1
  let closed = false
  for (const raw of lines.slice(at + 1)) {
    const file = /(~?\/\S*\/plans\/\S+\.md)/.exec(raw)
    if (file) plan_file = file[1]
    const m = /^\s*(❯)?\s*(\d)\.\s+(.*?)\s*$/.exec(raw)
    if (m && !closed) {
      options.push({ n: Number(m[2]), text: m[3], kind: "approve_each", selected: Boolean(m[1]) })
      continue
    }
    if (BOX_FOOT.test(raw)) {
      box = options.length - 1
      closed = true
      continue
    }
    // Words that wrapped continue the option above them.
    if (!closed && options.length && raw.trim()) options[options.length - 1].text += ` ${raw.trim()}`
    if (!raw.trim() && options.length) closed = true
  }
  if (!options.length || !options.some((o) => o.selected)) return null
  let typed: string | null = null
  options.forEach((o, i) => {
    if (i === box || CHANGE_BOX.test(o.text)) {
      o.kind = "change"
      if (!CHANGE_BOX.test(o.text)) typed = o.text
    } else if (!/manually approve/i.test(o.text)) o.kind = "approve_all"
  })
  return { options, plan_file, typed }
}

// ── the person's answer ─────────────────────────────────────────────────────

export type Choice = "take" | "leave"

export interface ChangeAnswer {
  code: string
  choice: Choice | null
  note: string
}

export interface PlanAnswer {
  changes: ChangeAnswer[]
  /** the person's own words, for the whole plan */
  words: string
}

const sentence = (s: string) => {
  // A key a terminal would act on is not a word, and what is shown must be what is typed.
  const t = s.replace(/\s+/g, " ").replace(/[\u0000-\u001F\u007F]/g, "").trim()
  return !t || /[.!?…]$/.test(t) ? t : `${t}.`
}
const list = (codes: string[]) => (codes.length < 2 ? codes.join("") : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]}`)

/**
 * The answer as one line, which is how a dialog's box takes it. It names each change by its code and
 * points at the reading for the rest, so a long reading is not typed again. A change the person did not
 * decide is said to be undecided: it is never sent as a yes.
 */
export function composeAnswer(answer: PlanAnswer, reading: { changes: ReadingChange[]; path: string }): string {
  const known = new Map(reading.changes.map((c) => [c.code, c]))
  const said = answer.changes.filter((c) => known.has(c.code))
  const codes = (choice: Choice) => said.filter((c) => c.choice === choice).map((c) => c.code)
  const take = codes("take")
  const leave = codes("leave")
  const open = reading.changes.map((c) => c.code).filter((code) => !take.includes(code) && !leave.includes(code))
  const parts: string[] = []
  if (take.length) parts.push(`Revise the plan with ${list(take)} from Miette's reading, ${reading.path}.`)
  if (leave.length) parts.push(`Leave out ${list(leave)}${take.length ? "" : ` of Miette's reading, ${reading.path}`}.`)
  for (const c of said) if (c.note.trim()) parts.push(`On ${c.code}: ${sentence(c.note)}`)
  if ((take.length || leave.length) && open.length) parts.push(`I have not decided ${list(open)}: say what you would do with ${open.length > 1 ? "them" : "it"}.`)
  if (answer.words.trim()) parts.push(sentence(answer.words))
  return parts.join(" ")
}

/** What a person decided so far, kept in their browser with the versions it was decided on. */
export interface AnswerDraft {
  plan: string | null
  reading: string | null
  choices: Record<string, Choice | null>
  notes: Record<string, string>
  /** each decided change as it read then */
  of: Record<string, string>
  words: string
}

export const changeText = (c: ReadingChange) => `${c.title}\n${c.body}`
export const emptyDraft = (plan: string | null, reading: string | null): AnswerDraft => ({ plan, reading, choices: {}, notes: {}, of: {}, words: "" })

/**
 * A draft made on an earlier reading or an earlier plan, brought to what is shown now. Miette may file
 * again while a person decides, and her "V2" can then mean another change: a choice stays only where the
 * change reads the same, and on the same plan. What the person wrote is never dropped: a note stays with
 * its change, and joins their words when the change is gone. `reopened` and `moved` name both, so the page says it.
 */
export function carryDraft(draft: AnswerDraft, now: { plan: string | null; reading: string | null; changes: ReadingChange[] }): { draft: AnswerDraft; reopened: string[]; moved: string[]; another_plan: boolean } {
  const another_plan = draft.plan !== now.plan
  const reopened: string[] = []
  const moved: string[] = []
  if (!another_plan && draft.reading === now.reading) return { draft, reopened, moved, another_plan }
  const next = { ...emptyDraft(now.plan, now.reading), words: draft.words }
  const reads = new Map(now.changes.map((c) => [c.code, changeText(c)]))
  for (const code of [...new Set([...Object.keys(draft.choices), ...Object.keys(draft.notes)])].sort()) {
    const note = draft.notes[code]?.trim() ? draft.notes[code] : ""
    if (!draft.choices[code] && !note) continue
    const text = reads.get(code)
    if (note && text !== undefined) next.notes[code] = note
    else if (note) {
      next.words = [next.words.trimEnd(), `On ${code}: ${sentence(note)}`].filter(Boolean).join("\n")
      moved.push(code)
    }
    if (text !== undefined) next.of[code] = text
    if (!another_plan && text !== undefined && text === draft.of[code]) next.choices[code] = draft.choices[code] ?? null
    else if (draft.choices[code] || !moved.includes(code)) reopened.push(code)
  }
  return { draft: next, reopened, moved, another_plan }
}

/** Whether what was typed is what the box now shows. The box wraps and tmux may cut it, so spaces do not count and the two ends must be there. */
export function boxHolds(typed: string | null, sent: string): boolean {
  if (!typed) return false
  const bare = (s: string) => s.replace(/\s+/g, "")
  const [shown, want] = [bare(typed), bare(sent)]
  return shown === want || (want.length > 80 && shown.includes(want.slice(0, 40)) && shown.endsWith(want.slice(-40)))
}
