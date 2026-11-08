// @miadi/teachings: a teaching explains how the Miadi Factory works, in words a twelve-year-old can follow.
// It is a Markdown file in the teachings/ folder of the episode that holds its subject, with a front matter of
// plain `key: value` lines. Specification: Episode 573, rispecs/teachings/teachings.rispec.md.
// No runtime dependency, so the factory can import this source directly, as it does for packages/voice.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

export const TEACHINGS_FOLDER = "teachings"
export const REQUESTS_FILE = "requests.jsonl"

export type Teaching = {
  /** The file name without `.md`, and the `teaching:` key. */
  slug: string
  title: string
  /** The voice that teaches it, `miette` first. */
  teacher: string
  audience?: string
  /** The question the teaching answers. */
  answers?: string
  /** The terms it explains. */
  explains: string[]
  /** The voice message id of its spoken version. */
  voice?: string
  asked_by?: string
  asked_on?: string
  /** The `at` of the request this teaching answers (`teachings/requests.jsonl`), when it answers one. */
  request?: string
  /** The skill an agent loads for the same subject. */
  skill?: string
  /** The episode folder that holds it, and its number when the folder name carries one. */
  episode: string
  episodeNumber?: number
  /** The file, relative to the chronicle root. */
  file: string
  /** One entry per paragraph, each paragraph's lines joined by a space. */
  paragraphs: string[]
  /** Last change of the file, in ms. */
  modified: number
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/
const EPISODE_FOLDER = /^\d{4}-\d{2}-\d{2}-episode-(\d+)-/

/** The front matter and the paragraphs of a teaching's text. Lines that are not `key: value` are ignored. */
export function splitTeaching(text: string): { fields: Record<string, string>; paragraphs: string[] } {
  const fields: Record<string, string> = {}
  let body = text.replace(/\r\n/g, "\n")
  const match = body.match(/^---\n([\s\S]*?)\n---\n?/)
  if (match) {
    for (const line of match[1].split("\n")) {
      const kv = line.match(/^([a-z_]+):\s*(.*)$/)
      if (kv) fields[kv[1]] = kv[2].trim()
    }
    body = body.slice(match[0].length)
  }
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.split("\n").map((l) => l.trim()).join(" ").trim())
    .filter(Boolean)
  return { fields, paragraphs }
}

/** `[a, b, c]` or `a, b, c` as a list. */
export function listOf(value: string | undefined): string[] {
  if (!value) return []
  return value
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

/** A teaching from its text and where it was read. Answers null when the file is not a teaching. */
export function parseTeaching(text: string, where: { episode: string; slug: string; file: string; modified?: number }): Teaching | null {
  const { fields, paragraphs } = splitTeaching(text)
  if (!fields.title || paragraphs.length === 0) return null
  if (fields.teaching && fields.teaching !== where.slug) return null
  const number = where.episode.match(EPISODE_FOLDER)?.[1]
  return {
    slug: where.slug,
    title: fields.title,
    teacher: fields.teacher || "miette",
    ...(fields.audience ? { audience: fields.audience } : {}),
    ...(fields.answers ? { answers: fields.answers } : {}),
    explains: listOf(fields.explains),
    ...(fields.voice ? { voice: fields.voice } : {}),
    ...(fields.asked_by ? { asked_by: fields.asked_by } : {}),
    ...(fields.asked_on ? { asked_on: fields.asked_on } : {}),
    ...(fields.request ? { request: fields.request } : {}),
    ...(fields.skill ? { skill: fields.skill } : {}),
    episode: where.episode,
    ...(number ? { episodeNumber: Number(number) } : {}),
    file: where.file,
    paragraphs,
    modified: where.modified ?? 0,
  }
}

const isDir = (p: string) => {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

const byNewest = (a: Teaching, b: Teaching) => b.modified - a.modified || a.slug.localeCompare(b.slug)

/** The teachings in one episode folder (`<root>/<episode>/teachings/*.md`), newest first. A link is never followed. */
function readTeachingsDir(chronicleRoot: string, episode: string): Teaching[] {
  const found: Teaching[] = []
  const dir = join(chronicleRoot, episode, TEACHINGS_FOLDER)
  if (!isDir(dir)) return found
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue
    const slug = entry.name.slice(0, -3)
    if (!SLUG.test(slug)) continue
    const path = join(dir, entry.name)
    const teaching = parseTeaching(readFileSync(path, "utf8"), {
      episode,
      slug,
      file: `${episode}/${TEACHINGS_FOLDER}/${entry.name}`,
      modified: statSync(path).mtimeMs,
    })
    if (teaching) found.push(teaching)
  }
  return found.sort(byNewest)
}

/** Every teaching in the chronicle (`<root>/<episode>/teachings/<slug>.md`), newest first. */
export function listTeachings(chronicleRoot: string): Teaching[] {
  let episodes: string[] = []
  try {
    episodes = readdirSync(chronicleRoot)
  } catch {
    return []
  }
  return episodes
    .filter((episode) => EPISODE_FOLDER.test(episode))
    .flatMap((episode) => readTeachingsDir(chronicleRoot, episode))
    .sort(byNewest)
}

/**
 * The episode folder a number or a folder name points at, or null. A folder name is taken as given when it is
 * an episode folder; a number is matched on the folder names alone, so nothing is read before the match.
 */
export function episodeFolder(chronicleRoot: string, episode: string | number): string | null {
  const wanted = String(episode).trim()
  if (!wanted) return null
  if (EPISODE_FOLDER.test(wanted)) return wanted.includes("/") ? null : wanted
  if (!/^\d+$/.test(wanted)) return null
  const number = wanted.replace(/^0+/, "") || "0"
  let folders: string[] = []
  try {
    folders = readdirSync(chronicleRoot)
  } catch {
    return null
  }
  return folders.find((f) => f.match(EPISODE_FOLDER)?.[1].replace(/^0+/, "") === number) ?? null
}

/** The teachings of one episode (number or folder name), newest first. Only that folder is read. */
export function teachingsOf(chronicleRoot: string, episode: string | number): Teaching[] {
  const folder = episodeFolder(chronicleRoot, episode)
  return folder ? readTeachingsDir(chronicleRoot, folder) : []
}

/** One teaching by its episode (number or folder name) and slug, or null. */
export function findTeaching(chronicleRoot: string, episode: string | number, slug: string): Teaching | null {
  if (!SLUG.test(slug)) return null
  return teachingsOf(chronicleRoot, episode).find((t) => t.slug === slug) ?? null
}

// ---------------------------------------------------------------------------------------------------------------
// Terms: what the teachings explain, as one index a reader looks a word up in.

/** The term without its leading article and in lower case: `an episode` and `the episode` are one term, `episode`. */
export function termKey(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, "")
    .replace(/\s+/g, " ")
}

/** The anchor of a term on the section's page: `#term-<slug>`. */
export function termSlug(term: string): string {
  return termKey(term)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export type TermEntry = {
  /** The term as a reader looks it up, without its article. */
  term: string
  slug: string
  /** The teachings that explain it, newest first. */
  teachings: Teaching[]
}

/** Every term the teachings explain, each with the teachings that explain it, in alphabetical order. */
export function termsIndex(teachings: Teaching[]): TermEntry[] {
  const byKey = new Map<string, TermEntry>()
  for (const t of [...teachings].sort(byNewest)) {
    for (const raw of t.explains) {
      const key = termKey(raw)
      if (!key) continue
      const entry = byKey.get(key) ?? { term: key, slug: termSlug(key), teachings: [] }
      if (!entry.teachings.includes(t)) entry.teachings.push(t)
      byKey.set(key, entry)
    }
  }
  return [...byKey.values()].sort((a, b) => a.term.localeCompare(b.term))
}

export type TextPart = { text: string; term?: string }

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * A text cut where the terms occur: the first occurrence of each term (on word boundaries, a trailing `s`
 * allowed, case ignored) is a part carrying the term's key, the rest are plain parts. The longest term is
 * matched first, so `talking circle` is never cut as `circle`. Terms already marked are skipped, so a page
 * marks each term once across the paragraphs it passes in order.
 */
export function markTerms(text: string, terms: string[], alreadyMarked: Set<string> = new Set()): TextPart[] {
  const keys = [...new Set(terms.map(termKey).filter((k) => k && !alreadyMarked.has(k)))].sort((a, b) => b.length - a.length)
  const marks: { start: number; end: number; term: string }[] = []
  const free = (start: number, end: number) => marks.every((m) => end <= m.start || start >= m.end)
  for (const key of keys) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRe(key)}s?(?![a-z0-9])`, "gi")
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      if (free(m.index, m.index + m[0].length)) {
        marks.push({ start: m.index, end: m.index + m[0].length, term: key })
        break
      }
    }
  }
  marks.sort((a, b) => a.start - b.start)
  const parts: TextPart[] = []
  let at = 0
  for (const m of marks) {
    if (m.start > at) parts.push({ text: text.slice(at, m.start) })
    parts.push({ text: text.slice(m.start, m.end), term: m.term })
    alreadyMarked.add(m.term)
    at = m.end
  }
  if (at < text.length) parts.push({ text: text.slice(at) })
  return parts
}

export type EpisodeTeachings = {
  episode: string
  episodeNumber?: number
  /** Its teachings, newest first. */
  teachings: Teaching[]
}

/**
 * The teachings grouped under the episode that produced them, the episode with the newest teaching first. An
 * episode listed here has reached the stage where a teaching is available for it (specification S7); the stage
 * is read from the files, `<episode>/teachings/*.md`, and nowhere else.
 */
export function byEpisode(teachings: Teaching[]): EpisodeTeachings[] {
  const groups = new Map<string, EpisodeTeachings>()
  for (const t of [...teachings].sort(byNewest)) {
    const group = groups.get(t.episode) ?? { episode: t.episode, ...(t.episodeNumber !== undefined ? { episodeNumber: t.episodeNumber } : {}), teachings: [] }
    group.teachings.push(t)
    groups.set(t.episode, group)
  }
  return [...groups.values()]
}

/**
 * The teachings nearest to one: those of the same episode first, then those that explain the same terms, at
 * most `max`. The teaching itself is never among them.
 */
export function relatedTeachings(all: Teaching[], teaching: Teaching, max = 5): Teaching[] {
  const mine = new Set(teaching.explains.map(termKey))
  return all
    .filter((t) => t.file !== teaching.file)
    .map((t) => ({ t, score: (t.episode === teaching.episode ? 100 : 0) + t.explains.filter((e) => mine.has(termKey(e))).length }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || byNewest(a.t, b.t))
    .slice(0, max)
    .map((s) => s.t)
}

// ---------------------------------------------------------------------------------------------------------------
// Requests: a person's words asking for a teaching, kept exact.

/** Whether the circle heard the request: the ceremony entry, or why it is owed. */
export type CircleHeard = { state: "spoken"; ceremony: string; entry: string } | { state: "owed"; reason: string }

export type TeachingRequest = {
  at: string
  person: { id: string; name: string }
  /** What the person wants explained, exactly as written. */
  question: string
  /** Addresses the person named (an episode, an inquiry, a review), as given. */
  about: string[]
  /** How the words were given, when the page knows. */
  how?: "typed" | "dictated"
  /** Set by a later `said` line once the circle was asked. Absent while the request has not been said. */
  circle?: CircleHeard
  /** Set by later `stage` lines, as the agents work on it (S7). Absent while it is only asked. */
  stage?: RequestStage
  /** The episode that hosts, or will host, the teaching, once an evaluation found or proposed one. */
  host?: string
  /** The teaching written for it, `<episode>/<slug>`, once written. */
  written?: string
}

/** A later line of `requests.jsonl`: the request at `said` was said in the circle, or the circle refused it, at `at`. */
export type SaidLine = { said: string; at: string; circle: CircleHeard }

/**
 * The stages a request passes through once the agents take it up (specification S7): it is being evaluated, a
 * host episode is found, or a new episode is proposed for it, the teaching is written, the teaching is spoken.
 */
export const REQUEST_STAGES = ["evaluating", "host-found", "episode-proposed", "written", "spoken"] as const
export type RequestStage = (typeof REQUEST_STAGES)[number]

/**
 * A later line of `requests.jsonl` written by an agent: the request at `request` reached `stage` at `at`.
 * `host` names the episode (folder or number) found or proposed; `teaching` names the file written,
 * `<episode>/<slug>`; `by` is the seat; `note` is one line a person can read.
 */
export type StageLine = { request: string; at: string; stage: RequestStage; host?: string; teaching?: string; by?: { id: string; name: string }; note?: string }

export const isRequestStage = (value: unknown): value is RequestStage => typeof value === "string" && (REQUEST_STAGES as readonly string[]).includes(value)

export const QUESTION_MAX = 4000
export const ABOUT_MAX = 8

/** A request as it will be kept, or the reason it is refused. The question is kept exact. */
export function teachingRequest(input: { question?: unknown; about?: unknown }, person: { id: string; name: string }, at = new Date()): { request: TeachingRequest } | { refused: string } {
  const question = typeof input.question === "string" ? input.question : ""
  if (!question.trim()) return { refused: "Write what you would like explained." }
  if (question.length > QUESTION_MAX) return { refused: `A request is at most ${QUESTION_MAX} characters.` }
  const raw = Array.isArray(input.about) ? input.about : typeof input.about === "string" ? input.about.split(/[\s,]+/) : []
  const about = raw.map((a) => String(a).trim()).filter(Boolean)
  if (about.length > ABOUT_MAX) return { refused: `Name at most ${ABOUT_MAX} things it is about.` }
  if (about.some((a) => a.length > 300)) return { refused: "An address is at most 300 characters." }
  return { request: { at: at.toISOString(), person, question, about } }
}

/** The file that keeps an episode's requests. */
export const requestsFile = (episodeDir: string) => join(episodeDir, TEACHINGS_FOLDER, REQUESTS_FILE)

/** Append one line, a request, a `said` line or a `stage` line, to `<episodeDir>/teachings/requests.jsonl`, and answer the file's path. */
export function keepTeachingRequest(episodeDir: string, line: TeachingRequest | SaidLine | StageLine): string {
  const dir = join(episodeDir, TEACHINGS_FOLDER)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const file = requestsFile(episodeDir)
  appendFileSync(file, `${JSON.stringify(line)}\n`)
  return file
}

/**
 * The requests kept in an episode, oldest first. The file only grows: a `said` line sets the circle's answer on
 * the request it names, a `stage` line sets its stage, host and written teaching. A line that does not parse,
 * or is none of these, is skipped and stays in the file.
 */
export function readTeachingRequests(episodeDir: string): TeachingRequest[] {
  const file = requestsFile(episodeDir)
  if (!existsSync(file)) return []
  const requests: TeachingRequest[] = []
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue
    let value: unknown
    try {
      value = JSON.parse(line)
    } catch {
      continue
    }
    if (!value || typeof value !== "object") continue
    const v = value as Record<string, unknown>
    if (typeof v.question === "string" && typeof v.at === "string") requests.push(v as unknown as TeachingRequest)
    else if (typeof v.said === "string" && v.circle) {
      const request = requests.find((r) => r.at === v.said)
      if (request) request.circle = v.circle as CircleHeard
    } else if (typeof v.request === "string" && isRequestStage(v.stage)) {
      const request = requests.find((r) => r.at === v.request)
      if (!request) continue
      request.stage = v.stage
      if (typeof v.host === "string" && v.host) request.host = v.host
      if (typeof v.teaching === "string" && v.teaching) request.written = v.teaching
    }
  }
  return requests
}

/**
 * Where a request stands, for a person reading the section: the circle has not heard it (`owed`), the circle
 * heard it and no agent has taken it up (`heard`), an agent's stage (S7), or a teaching answers it
 * (`answered`), which is the stage `written` or `spoken` with the teaching found in the section.
 */
export type RequestState = "owed" | "heard" | RequestStage | "answered"

export const REQUEST_STATE_LABEL: Record<RequestState, string> = {
  owed: "The circle has not heard it",
  heard: "Heard, waiting for an agent",
  evaluating: "Being evaluated",
  "host-found": "An episode will host it",
  "episode-proposed": "A new episode is proposed for it",
  written: "Written, not yet in the section",
  spoken: "Spoken, not yet in the section",
  answered: "Answered",
}

export type RequestWithState = TeachingRequest & { state: RequestState; teaching?: Teaching }

/**
 * Each request with its state, newest first. A teaching answers a request when its `request:` key names the
 * request's `at`, or when a stage line named the teaching that was written and it is in the section.
 */
export function requestStates(requests: TeachingRequest[], teachings: Teaching[]): RequestWithState[] {
  const answers = new Map<string, Teaching>()
  for (const t of teachings) if (t.request) answers.set(t.request, t)
  const byRef = new Map<string, Teaching>(teachings.map((t) => [`${t.episode}/${t.slug}`, t]))
  return [...requests]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((r) => {
      const teaching = answers.get(r.at) ?? (r.written ? byRef.get(r.written) : undefined)
      if (teaching) return { ...r, state: "answered" as const, teaching }
      if (r.stage) return { ...r, state: r.stage }
      return { ...r, state: r.circle?.state === "spoken" ? ("heard" as const) : ("owed" as const) }
    })
}

// ---------------------------------------------------------------------------------------------------------------
// Answers to a teaching, paragraph by paragraph: the practice the first teaching teaches, done on the teaching.
// A reader answers a paragraph "makes sense" or "does not make sense", with a note. The answers are kept exact in
// `teachings/<slug>.answers.jsonl` beside the teaching, and the teacher revises the paragraph from them.

export const ANSWER_STANCES = ["makes-sense", "does-not-make-sense"] as const
export type AnswerStance = (typeof ANSWER_STANCES)[number]
export const ANSWER_STANCE_LABEL: Record<AnswerStance, string> = { "makes-sense": "Makes sense", "does-not-make-sense": "Does not make sense" }
export const isAnswerStance = (value: unknown): value is AnswerStance => typeof value === "string" && (ANSWER_STANCES as readonly string[]).includes(value)

export const NOTE_MAX = 2000
/** How much of a paragraph is kept with an answer, so an answer to a paragraph that was since revised is told apart. */
export const QUOTE_LENGTH = 120

export type ParagraphAnswer = {
  at: string
  person: { id: string; name: string }
  /** The teaching's slug. */
  teaching: string
  /** The paragraph's index, from 0. */
  paragraph: number
  /** The paragraph's first words when it was answered. */
  quote: string
  stance: AnswerStance
  note?: string
  how: "typed" | "dictated"
  /** What the circle answered, folded in from a later `said` line. */
  circle?: CircleHeard
}

export const quoteOf = (paragraph: string) => paragraph.slice(0, QUOTE_LENGTH)
export const answersFile = (episodeDir: string, slug: string) => join(episodeDir, TEACHINGS_FOLDER, `${slug}.answers.jsonl`)

/** An answer as it will be kept, or the reason it is refused. The note is kept exact. */
export function paragraphAnswer(
  input: { paragraph?: unknown; stance?: unknown; note?: unknown; how?: unknown },
  teaching: Pick<Teaching, "slug" | "paragraphs">,
  person: { id: string; name: string },
  at = new Date(),
): { answer: ParagraphAnswer } | { refused: string } {
  const paragraph = typeof input.paragraph === "number" ? input.paragraph : Number.NaN
  if (!Number.isInteger(paragraph) || paragraph < 0 || paragraph >= teaching.paragraphs.length) return { refused: "That paragraph is not in this teaching." }
  if (!isAnswerStance(input.stance)) return { refused: "Answer makes sense or does not make sense." }
  const note = typeof input.note === "string" ? input.note : ""
  if (note.length > NOTE_MAX) return { refused: `A note is at most ${NOTE_MAX} characters.` }
  return {
    answer: {
      at: at.toISOString(),
      person,
      teaching: teaching.slug,
      paragraph,
      quote: quoteOf(teaching.paragraphs[paragraph]),
      stance: input.stance,
      ...(note.trim() ? { note } : {}),
      how: input.how === "dictated" ? "dictated" : "typed",
    },
  }
}

/** Append one line, an answer or a `said` line, beside the teaching, and answer the file's path. */
export function keepParagraphAnswer(episodeDir: string, slug: string, line: ParagraphAnswer | SaidLine): string {
  const dir = join(episodeDir, TEACHINGS_FOLDER)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const file = answersFile(episodeDir, slug)
  appendFileSync(file, `${JSON.stringify(line)}\n`)
  return file
}

/** The answers kept beside a teaching, oldest first, each with what the circle answered. A line that does not parse is skipped. */
export function readParagraphAnswers(episodeDir: string, slug: string): ParagraphAnswer[] {
  const file = answersFile(episodeDir, slug)
  if (!existsSync(file)) return []
  const answers: ParagraphAnswer[] = []
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue
    let v: Record<string, unknown>
    try {
      v = JSON.parse(line)
    } catch {
      continue
    }
    if (!v || typeof v !== "object") continue
    if (typeof v.at === "string" && typeof v.paragraph === "number" && isAnswerStance(v.stance) && v.person) answers.push(v as unknown as ParagraphAnswer)
    else if (typeof v.said === "string" && v.circle) {
      const answer = answers.find((a) => a.at === v.said)
      if (answer) answer.circle = v.circle as CircleHeard
    }
  }
  return answers
}

export type ParagraphTally = {
  paragraph: number
  makesSense: number
  doesNotMakeSense: number
  /** The notes people left on this paragraph as it reads now, newest first. */
  notes: { person: string; stance: AnswerStance; note: string; at: string }[]
  /** The reader's own answer to this paragraph as it reads now. */
  mine?: AnswerStance
  /** Answers given to an earlier wording of this paragraph. */
  earlier: number
}

/**
 * One tally per paragraph. A person's latest answer to a paragraph counts, and only while the paragraph still
 * begins with the words they answered: a revised paragraph starts again, and the earlier answers are counted apart.
 */
export function tallyAnswers(answers: ParagraphAnswer[], paragraphs: string[], readerId?: string): ParagraphTally[] {
  const latest = new Map<string, ParagraphAnswer>()
  for (const a of answers) latest.set(`${a.person.id}\u0000${a.paragraph}`, a)
  return paragraphs.map((text, paragraph) => {
    const quote = quoteOf(text)
    const here = [...latest.values()].filter((a) => a.paragraph === paragraph)
    const current = here.filter((a) => a.quote === quote)
    const mine = readerId ? current.find((a) => a.person.id === readerId)?.stance : undefined
    return {
      paragraph,
      makesSense: current.filter((a) => a.stance === "makes-sense").length,
      doesNotMakeSense: current.filter((a) => a.stance === "does-not-make-sense").length,
      notes: current
        .filter((a) => a.note)
        .sort((a, b) => b.at.localeCompare(a.at))
        .map((a) => ({ person: a.person.name, stance: a.stance, note: a.note as string, at: a.at })),
      ...(mine ? { mine } : {}),
      earlier: here.length - current.length,
    }
  })
}
