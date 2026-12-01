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
  /** The day of its last revision (`YYYY-MM-DD`), when it was revised after it was first written. */
  revised_on?: string
  /** What caused the revision: an issue, a commit, or a person's words with where and when they were said. */
  revised_for?: string
  /** The chronicle commit that holds the text before the revision, so the earlier text stays reachable. */
  revised_from?: string
  /** The language it is written in, as a code (`en`, `fr`). */
  language?: string
  /** The teaching it translates: `<slug>` in the same episode, or `<episode number or folder>/<slug>`. */
  translates?: string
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
    ...(fields.revised_on ? { revised_on: fields.revised_on } : {}),
    ...(fields.revised_for ? { revised_for: fields.revised_for } : {}),
    ...(fields.revised_from ? { revised_from: fields.revised_from } : {}),
    ...(fields.language ? { language: fields.language.toLowerCase() } : {}),
    ...(fields.translates ? { translates: fields.translates } : {}),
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

export const STAGING_FOLDER = "_staging_for_new_episodes"

/**
 * The teachings waiting in staged folders (`<root>/_staging_for_new_episodes/<name>/teachings/*.md`), newest first.
 * A staged folder is not an episode, so `listTeachings` and the section do not show these. The `evaluate` step reads
 * them as candidates: a subject may already be taught in a folder that has no episode yet (jgwill/Miadi#1152).
 */
export function listStagedTeachings(chronicleRoot: string): Teaching[] {
  let names: string[] = []
  try {
    names = readdirSync(join(chronicleRoot, STAGING_FOLDER))
  } catch {
    return []
  }
  return names
    .filter((name) => !name.startsWith(".") && isDir(join(chronicleRoot, STAGING_FOLDER, name)))
    .flatMap((name) => readTeachingsDir(chronicleRoot, `${STAGING_FOLDER}/${name}`))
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
// A teaching named by another line: a request that revises it, a translation of it.

/** `<episode folder>/<slug>`: how a request line and a stage line name a teaching. */
export const teachingRef = (t: Pick<Teaching, "episode" | "slug">) => `${t.episode}/${t.slug}`

const TEACHING_REF = /^(?:([^\s/]{1,200})\/)?([a-z0-9][a-z0-9-]{0,80})$/

/**
 * The teaching a reference names, among those given, or null: `<episode folder>/<slug>`, `<episode number>/<slug>`
 * (leading zeros ignored), or `<slug>` alone, which is looked for in the episode of `from`.
 */
export function resolveTeachingRef(all: Teaching[], ref: string, from?: Pick<Teaching, "episode">): Teaching | null {
  const match = ref.trim().match(TEACHING_REF)
  if (!match) return null
  const [, episode, slug] = match
  if (!episode) return from ? (all.find((t) => t.episode === from.episode && t.slug === slug) ?? null) : null
  const number = /^\d+$/.test(episode) ? Number(episode) : null
  return all.find((t) => t.slug === slug && (t.episode === episode || (number !== null && t.episodeNumber === number))) ?? null
}

/** The language names the section says in words. A code it does not know is shown as it is. */
export const LANGUAGE_NAME: Record<string, string> = { en: "English", fr: "French" }
export const languageName = (code: string) => LANGUAGE_NAME[code.toLowerCase()] ?? code

export type Translation = {
  teaching: Teaching
  /**
   * Which of the two has not received the other's last revision: `this` when the other was revised later, `other`
   * when this one was, null when neither was revised or both were on the same day.
   */
  behind: "this" | "other" | null
}

/**
 * The other versions of a teaching: the one its `translates` key names, and each teaching whose `translates` key
 * names it. One key on the translation is enough for both pages to show the pair. `behind` compares `revised_on`.
 */
export function translationsOf(all: Teaching[], teaching: Teaching): Translation[] {
  const found = new Map<string, Teaching>()
  const original = teaching.translates ? resolveTeachingRef(all, teaching.translates, teaching) : null
  if (original && original.file !== teaching.file) found.set(original.file, original)
  for (const t of all) {
    if (t.file === teaching.file || !t.translates) continue
    if (resolveTeachingRef(all, t.translates, t)?.file === teaching.file) found.set(t.file, t)
  }
  return [...found.values()].map((other) => {
    const mine = teaching.revised_on ?? ""
    const theirs = other.revised_on ?? ""
    return { teaching: other, behind: mine > theirs ? ("other" as const) : theirs > mine ? ("this" as const) : null }
  })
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
  /** How the words were given, when the page knows. `relayed`: a steward kept them for a person who asked somewhere else. */
  how?: "typed" | "dictated" | "relayed"
  /** For a relayed request: who kept it for the person, and the address of where the person asked. */
  relayed?: { by: { id: string; name: string }; from: string }
  /** The teaching this request asks to revise, `<episode folder>/<slug>`, when it is about one that exists. */
  revises?: string
  /** Set by a later `said` line once the circle was asked. Absent while the request has not been said. */
  circle?: CircleHeard
  /** Set by later `stage` lines, as the agents work on it (S7). Absent while it is only asked. */
  stage?: RequestStage
  /** The episode that hosts, or will host, the teaching, once an evaluation found or proposed one. */
  host?: string
  /** The teaching written for it, `<episode>/<slug>`, once written. */
  written?: string
  /** The circle and ceremony where the request is talked about once a steward chose them, when they did. */
  held?: Held
  /** What stewards, reviewers and agents wrote on the request, oldest first: stage notes and editorial notes. */
  notes?: RequestNote[]
}

/** Where a request is talked about: a circle of the wheel (its node id) and a ceremony in it (its id). */
export type Held = { circle?: string; ceremony?: string }

/** One note on a request: who wrote it and when, the words, and the stage it came with when it came with one. */
export type RequestNote = { at: string; note: string; by?: { id: string; name: string }; stage?: RequestStage }

/** A later line of `requests.jsonl`: the request at `request` is talked about in `held`, chosen by `by`. */
export type HeldLine = { request: string; at: string; held: Held; by: { id: string; name: string }; note?: string }

/** A later line of `requests.jsonl`: an editorial note on the request, by a steward or a reviewer. The teacher reads it. */
export type NoteLine = { request: string; at: string; note: string; by: { id: string; name: string } }

/** A later line of `requests.jsonl`: the request at `said` was said in the circle, or the circle refused it, at `at`. */
export type SaidLine = { said: string; at: string; circle: CircleHeard }

/**
 * The stages a request passes through once the agents take it up (specification S7): it is being evaluated, a
 * host episode is found, or a new episode is proposed for it, the teaching is drafted, read against its criteria
 * (in review), revised from what the review found, written, spoken. A first draft is never the last: a request may
 * go from `in-review` back to `revising` any number of times.
 */
export const REQUEST_STAGES = ["evaluating", "host-found", "episode-proposed", "drafting", "in-review", "revising", "written", "spoken"] as const
export type RequestStage = (typeof REQUEST_STAGES)[number]

/**
 * A later line of `requests.jsonl` written by an agent: the request at `request` reached `stage` at `at`.
 * `host` names the episode (folder or number) found or proposed; `teaching` names the file written,
 * `<episode>/<slug>`; `by` is the seat; `note` is one line a person can read.
 */
export type StageLine = { request: string; at: string; stage: RequestStage; host?: string; teaching?: string; by?: { id: string; name: string }; note?: string }

/** The line a steward or a reviewer writes; every kind is one JSON line of `requests.jsonl`. */
export type RequestLine = TeachingRequest | SaidLine | StageLine | HeldLine | NoteLine

export const isRequestStage = (value: unknown): value is RequestStage => typeof value === "string" && (REQUEST_STAGES as readonly string[]).includes(value)

export const QUESTION_MAX = 4000
export const ABOUT_MAX = 8

/** A request as it will be kept, or the reason it is refused. The question is kept exact. */
export function teachingRequest(
  input: { question?: unknown; about?: unknown; revises?: unknown; relayed?: { by: { id: string; name: string }; from: string } },
  person: { id: string; name: string },
  at = new Date(),
): { request: TeachingRequest } | { refused: string } {
  const question = typeof input.question === "string" ? input.question : ""
  if (!question.trim()) return { refused: "Write what you would like explained." }
  if (question.length > QUESTION_MAX) return { refused: `A request is at most ${QUESTION_MAX} characters.` }
  const raw = Array.isArray(input.about) ? input.about : typeof input.about === "string" ? input.about.split(/[\s,]+/) : []
  const about = raw.map((a) => String(a).trim()).filter(Boolean)
  if (about.length > ABOUT_MAX) return { refused: `Name at most ${ABOUT_MAX} things it is about.` }
  if (about.some((a) => a.length > 300)) return { refused: "An address is at most 300 characters." }
  const revises = typeof input.revises === "string" ? input.revises.trim() : ""
  if (revises && !/^[^\s/]{1,200}\/[a-z0-9][a-z0-9-]{0,80}$/.test(revises)) return { refused: "Name the teaching to revise by its episode and its name." }
  // A relayed request is kept for `person`, who asked at `from`, by the steward `by`. The words stay the person's.
  const from = input.relayed ? String(input.relayed.from ?? "").trim() : ""
  if (input.relayed && !from) return { refused: "Say where they asked: an address, a mail, a session or an issue." }
  if (from.length > 300) return { refused: "Where they asked is at most 300 characters." }
  const relayed = input.relayed ? { how: "relayed" as const, relayed: { by: input.relayed.by, from } } : {}
  return { request: { at: at.toISOString(), person, question, about, ...(revises ? { revises } : {}), ...relayed } }
}

/** The file that keeps an episode's requests. */
export const requestsFile = (episodeDir: string) => join(episodeDir, TEACHINGS_FOLDER, REQUESTS_FILE)

/** Append one line, a request, a `said` line or a `stage` line, to `<episodeDir>/teachings/requests.jsonl`, and answer the file's path. */
export function keepTeachingRequest(episodeDir: string, line: RequestLine): string {
  const dir = join(episodeDir, TEACHINGS_FOLDER)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const file = requestsFile(episodeDir)
  appendFileSync(file, `${JSON.stringify(line)}\n`)
  return file
}

const personOf = (value: unknown): { id: string; name: string } | undefined => {
  const v = value as { id?: unknown; name?: unknown } | null
  return v && typeof v.id === "string" && typeof v.name === "string" ? { id: v.id, name: v.name } : undefined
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
    } else if (typeof v.request === "string") {
      const request = requests.find((r) => r.at === v.request)
      if (!request) continue
      const at = typeof v.at === "string" ? v.at : ""
      const by = personOf(v.by)
      const note = typeof v.note === "string" && v.note.trim() ? v.note.trim() : undefined
      if (isRequestStage(v.stage)) {
        request.stage = v.stage
        if (typeof v.host === "string" && v.host) request.host = v.host
        if (typeof v.teaching === "string" && v.teaching) request.written = v.teaching
        if (note) (request.notes ??= []).push({ at, note, ...(by ? { by } : {}), stage: v.stage })
      } else if (v.held && typeof v.held === "object") {
        const held = v.held as Record<string, unknown>
        request.held = {
          ...(typeof held.circle === "string" && held.circle ? { circle: held.circle } : {}),
          ...(typeof held.ceremony === "string" && held.ceremony ? { ceremony: held.ceremony } : {}),
        }
        if (note) (request.notes ??= []).push({ at, note, ...(by ? { by } : {}) })
      } else if (note) {
        (request.notes ??= []).push({ at, note, ...(by ? { by } : {}) })
      }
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
  drafting: "Being drafted",
  "in-review": "Being read against its criteria",
  revising: "Being revised",
  written: "Written, not yet in the section",
  spoken: "Spoken, not yet in the section",
  answered: "Answered",
}

export type RequestWithState = TeachingRequest & {
  state: RequestState
  /** The teaching that answers the request, once it is in the section. */
  teaching?: Teaching
  /** The teaching the request asks to revise (`revises`), when the section holds it. */
  revising?: Teaching
}

/**
 * Each request with its state, newest first. A teaching answers a request when its `request:` key names the
 * request's `at`, or when a stage line named the teaching that was written and it is in the section. A request
 * that revises a teaching is answered the second way: the stage line `written` names the teaching once revised.
 */
export function requestStates(requests: TeachingRequest[], teachings: Teaching[]): RequestWithState[] {
  const answers = new Map<string, Teaching>()
  for (const t of teachings) if (t.request) answers.set(t.request, t)
  const byRef = new Map<string, Teaching>(teachings.map((t) => [`${t.episode}/${t.slug}`, t]))
  return [...requests]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((r) => {
      const teaching = answers.get(r.at) ?? (r.written ? byRef.get(r.written) : undefined)
      const revising = r.revises ? (resolveTeachingRef(teachings, r.revises) ?? undefined) : undefined
      const base = { ...r, ...(revising ? { revising } : {}) }
      if (teaching) return { ...base, state: "answered" as const, teaching }
      if (r.stage) return { ...base, state: r.stage }
      return { ...base, state: r.circle?.state === "spoken" ? ("heard" as const) : ("owed" as const) }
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

// ---------------------------------------------------------------------------------------------------------------
// The glossary: one page for each term the teachings explain, built only from what the teachings say.

/** The day a teaching's words date from: its last revision, else the day it was asked for. Empty when it carries neither. */
export const teachingDate = (t: Pick<Teaching, "revised_on" | "asked_on">): string => t.revised_on ?? t.asked_on ?? ""

/** The teaching whose words are the most recent first: by `teachingDate`, then by the file's last change. */
const byDate = (a: Teaching, b: Teaching) => teachingDate(b).localeCompare(teachingDate(a)) || byNewest(a, b)

/** A paragraph that says a term, with the teaching it is in and the day that teaching's words date from. */
export type TermSaying = { teaching: Teaching; paragraph: number; text: string; date: string }

/** One teaching's own sentence for a term: whether it says what the term is, and the day its words date from. */
export type TermDefinition = { text: string; teaching: Teaching; paragraph: number; defines: boolean; date: string }

export type TermPage = {
  term: string
  slug: string
  /** The sentence that defines the term today: the most recent one that says what it is, else the most recent that says it. */
  definition: TermDefinition | null
  /** Each teaching's own sentence for the term, the most recent first, so two definitions are told apart by their day. */
  definitions: TermDefinition[]
  /** The teachings that explain it, newest first. */
  teachings: Teaching[]
  /** Each paragraph that says it, one or more for each teaching that explains it. */
  said: TermSaying[]
  /** Terms explained by the same teachings, the most shared first. */
  together: { term: string; slug: string; shared: number }[]
}

/** A paragraph cut into sentences, each keeping its closing mark. */
export function sentencesOf(paragraph: string): string[] {
  return paragraph.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? []
}

const termRe = (key: string) => new RegExp(`(?<![a-z0-9])${escapeRe(key)}s?(?![a-z0-9])`, "i")

/**
 * The sentence in a teaching that defines a term: the term is named and then said to be something (`is`, `are`,
 * `means`, `called`, `named`), else the first sentence that says it. Nothing is written for the term: the words are
 * the teaching's, and the paragraph they are in is returned beside them.
 */
export function definingSentence(teaching: Teaching, term: string): { text: string; paragraph: number; defines: boolean } | null {
  const key = termKey(term)
  if (!key) return null
  const re = termRe(key)
  const defines = new RegExp(`(?<![a-z0-9])${escapeRe(key)}s?\\s+(?:is|are|means|stands for)\\b|\\b(?:called|named|is the name of)\\s+(?:an?\\s+|the\\s+)?${escapeRe(key)}\\b|["“]${escapeRe(key)}["”]\\s+means`, "i")
  let first: { text: string; paragraph: number; defines: boolean } | null = null
  for (let p = 0; p < teaching.paragraphs.length; p++) {
    for (const sentence of sentencesOf(teaching.paragraphs[p])) {
      if (!re.test(sentence)) continue
      if (defines.test(sentence)) return { text: sentence, paragraph: p, defines: true }
      first ??= { text: sentence, paragraph: p, defines: false }
    }
  }
  return first
}

/** A term's page, by its slug, or null when no teaching explains it. */
export function termPage(teachings: Teaching[], slug: string): TermPage | null {
  const index = termsIndex(teachings)
  const entry = index.find((e) => e.slug === slug)
  if (!entry) return null
  const re = termRe(entry.term)
  const said: TermSaying[] = []
  const definitions: TermDefinition[] = []
  // The most recent words first: a teaching revised later is read before one whose file merely changed later.
  for (const t of [...entry.teachings].sort(byDate)) {
    const date = teachingDate(t)
    const found = definingSentence(t, entry.term)
    if (found) definitions.push({ text: found.text, paragraph: found.paragraph, teaching: t, defines: found.defines, date })
    t.paragraphs.forEach((text, paragraph) => {
      if (re.test(text)) said.push({ teaching: t, paragraph, text, date })
    })
  }
  // The most recent teaching that defines the term wins; a sentence that only says it stands until one defines it.
  const definition = definitions.find((d) => d.defines) ?? definitions[0] ?? null
  const shared = new Map<string, number>()
  for (const t of entry.teachings) for (const other of t.explains) if (termKey(other) !== entry.term) shared.set(termKey(other), (shared.get(termKey(other)) ?? 0) + 1)
  const together = [...shared.entries()]
    .map(([term, count]) => ({ term, slug: termSlug(term), shared: count }))
    .sort((a, b) => b.shared - a.shared || a.term.localeCompare(b.term))
  return { term: entry.term, slug: entry.slug, definition, definitions, teachings: entry.teachings, said, together }
}

// ---------------------------------------------------------------------------------------------------------------
// The writing process: the steps a teaching passes through, and the prompt each step reads in the ceremonial store.

export type TeachingStep = {
  step: "evaluate" | "outline" | "draft" | "critique" | "revise" | "voice" | "glossary" | "media"
  label: string
  /** The request stage a request is in while this step runs, when the step has one. */
  stage?: RequestStage
  /** The prompt this step reads, in the Ceremonial tracing project. */
  prompt: string
  /** What the step produces. */
  produces: string
  /** The `{{variables}}` the prompt may name, each with what fills it. */
  variables: Record<string, string>
}

export const TEACHING_PROMPT_PREFIX = "miadi/teaching/miette-"
export const teachingPromptName = (step: TeachingStep["step"]) => `${TEACHING_PROMPT_PREFIX}${step}`

/** What every step fills from the request and the section, so a prompt can name any of them. */
const COMMON_VARIABLES: Record<string, string> = {
  question: "the request's words, exact",
  asker: "who asked",
  about: "the addresses the asker named, if any",
  host: "the episode that holds or will hold the teaching, if one was chosen",
  existing_terms: "the terms the section already explains",
  language: "the language the teaching is written in",
}

/** What fills `{{corrections}}`: a person's own words, never a reading of them (criterion C10). */
const CORRECTIONS = "a person's corrections on the subject, each copied word for word with who said it, where and when"

const step = (s: Omit<TeachingStep, "prompt" | "variables"> & { variables?: Record<string, string> }): TeachingStep => ({ ...s, prompt: teachingPromptName(s.step), variables: { ...COMMON_VARIABLES, ...(s.variables ?? {}) } })

/** The steps in the order they run. A revision may send a teaching from `critique` back to `revise` any number of times. */
export const TEACHING_STEPS: readonly TeachingStep[] = [
  step({ step: "evaluate", label: "Find where it belongs", stage: "evaluating", produces: "The episode that holds the subject, or the reasons to mint one, with the sources read.", variables: { candidates: "episodes, inquiries, reviews and staged folders (_staging_for_new_episodes/<name>) found for the subject, with the teachings already staged there", corrections: CORRECTIONS } }),
  step({ step: "outline", label: "Plan the teaching", stage: "drafting", produces: "The one question the teaching answers, the terms it explains, and one line for each paragraph.", variables: { sources: "the passages of the host episode the teaching may rely on", corrections: CORRECTIONS } }),
  step({ step: "draft", label: "Write the first version", stage: "drafting", produces: "The teaching file: front matter and one paragraph for each idea.", variables: { outline: "the outline of the previous step", sources: "the passages of the host episode the teaching may rely on", corrections: CORRECTIONS } }),
  step({ step: "critique", label: "Read it against its criteria", stage: "in-review", produces: "Findings with the exact words they concern, never replacement text.", variables: { draft: "the teaching as written", answers: "what readers answered paragraph by paragraph", notes: "the editorial notes on the request" } }),
  step({ step: "revise", label: "Revise from what was found", stage: "revising", produces: "A new version of the teaching and a line saying what changed and what did not.", variables: { draft: "the teaching as written", findings: "the findings of the critique", answers: "what readers answered paragraph by paragraph", notes: "the editorial notes on the request" } }),
  step({ step: "voice", label: "Write it to be heard", produces: "The script Miette speaks, from the revised teaching, with nothing added.", variables: { draft: "the revised teaching" } }),
  step({ step: "glossary", label: "Name the terms", produces: "The terms the teaching explains, each as the teaching itself says it.", variables: { draft: "the revised teaching" } }),
  step({ step: "media", label: "Brief the explainers", produces: "What a video, an infographic or an audio piece would show of this teaching, for a Deep Diver run.", variables: { draft: "the revised teaching" } }),
]

// ---------------------------------------------------------------------------------------------------------------
// The prompts: the text each writing step starts from until a steward saves a version in the ceremonial store.

/** The `{{names}}` a prompt text uses, once each, in the order they first appear. */
export function promptVariables(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]))]
}

/** What is wrong with a prompt text for a step, or null: it names a `{{variable}}` the step does not fill, or it is empty. */
export function promptProblem(stepName: TeachingStep["step"], text: string): string | null {
  const found = TEACHING_STEPS.find((s) => s.step === stepName)
  if (!found) return `There is no step ${stepName}.`
  if (!text.trim()) return "The prompt is empty."
  const unknown = promptVariables(text).filter((v) => !(v in found.variables))
  if (unknown.length) return `The prompt names ${unknown.map((v) => `{{${v}}}`).join(", ")}, which the step ${found.step} does not fill. It fills ${Object.keys(found.variables).map((v) => `{{${v}}}`).join(", ")}.`
  return null
}

/** The prompt with each `{{variable}}` replaced by its value, or by `[not given]` when the value is empty or missing. */
export function renderPrompt(text: string, values: Record<string, string | undefined>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, name: string) => values[name]?.trim() || "[not given]")
}

/** The criteria a teaching is read against, coded so a finding names the one it concerns. */
export const TEACHING_CRITERIA = `C1 Plain. Someone of twelve who has never seen the factory follows every sentence. No term is used before it is explained.
C2 One idea per paragraph. Each paragraph answers one part of the question.
C3 No metaphor, no analogy, no figure of speech. The thing itself is described.
C4 Grounded. Each claim about the factory is in the host episode's sources or in a teaching named in them. A claim with no source is marked unverified.
C5 Terms said as definitions. Each term in the explains list is defined in the sentence where it first appears ("X is ...", "X means ...", "called X").
C6 The question. The teaching says at its start what it will explain, in the language of the person who asked, and answers what they asked.
C7 What the reader can do. It ends by saying what the reader can do next: answer a paragraph, ask another teaching.
C8 To be heard. Sentences short enough to speak. No table, no list that does not read aloud.
C9 People. A person is named only where the source names them and they asked or agreed.
C10 Whose words. When the teaching says what a person said, it copies their words and says where and when they were said. A reading of their words is named as a reading, with who made it.
C11 Decided or proposed. The teaching says how the factory works today. What is drafted for a circle and not decided is said as proposed, with who decides.`

const FRAME = `You are Miette, who teaches how the Miadi Factory works. You write plainly, for someone of twelve who has never seen the factory. You do not flatter, you do not use metaphor or analogy, and you do not claim what no source says. Write in {{language}}.

The request, in the asker's words: {{question}}
Asked by: {{asker}}. About: {{about}}. Host episode: {{host}}.
Terms the section already explains: {{existing_terms}}.`

/** The text each step starts from. A steward's saved version replaces it. */
export const TEACHING_PROMPT_DEFAULTS: Record<TeachingStep["step"], string> = {
  evaluate: `${FRAME}

Find where this teaching belongs. Candidates found: {{candidates}}.
Corrections a person gave on the subject: {{corrections}}.
A staged folder is a candidate too: say "staged in <folder>" when the subject is held there and no episode exists yet. Name each correction that changes what an earlier source says.
Answer with: the episode that holds the subject (number and title) and why, or "no episode holds it" and what a new episode would be for. List each source you read as an address. Say which sources you did not read. Do not write the teaching.`,
  outline: `${FRAME}

Sources the teaching may rely on: {{sources}}.
Corrections a person gave on the subject, word for word and dated: {{corrections}}.
Plan the teaching. Where a correction and an earlier source disagree, plan from the correction and name both. Give: the one question it answers, in one sentence; the terms it explains, each with the source that says what it is; one line for each paragraph, naming the one idea it holds. Keep to {{language}}. Do not write the paragraphs.`,
  draft: `${FRAME}

Outline: {{outline}}
Sources the teaching may rely on: {{sources}}.
Corrections a person gave on the subject, word for word and dated: {{corrections}}.
A sentence that a correction concerns follows the correction, and quotes it with where and when it was said.
Write the teaching as a file: a front matter of plain key: value lines (teaching, title, teacher: miette, language, audience, answers, explains: [terms], asked_by, asked_on, request, and translates when it translates another teaching), then one paragraph for each idea of the outline. Define each term in the sentence where it first appears. End by saying what the reader can do next. Every claim needs a source in the sources above. Leave out what they do not say.

It is read against these criteria:
${TEACHING_CRITERIA}`,
  critique: `${FRAME}

Read this draft as a critic. You return findings with the exact words they concern. You never write replacement text.
Draft:
{{draft}}
What readers answered paragraph by paragraph: {{answers}}
Editorial notes on the request: {{notes}}

Criteria:
${TEACHING_CRITERIA}

One finding on each line: F<n> | paragraph <n> | "<the exact words>" | C<n> | what a reader meets there | what would settle it. Findings from readers' notes carry "reader" in place of a criterion. Say "no finding" for a criterion the draft meets, once, at the end.`,
  revise: `${FRAME}

Revise the draft from what was found. Change only what a finding or a note concerns. Keep every paragraph that no finding names, word for word, so readers' answers to it still count.
Draft:
{{draft}}
Findings: {{findings}}
What readers answered paragraph by paragraph: {{answers}}
Editorial notes on the request: {{notes}}

Return the revised teaching file, with revised_on (the day) and revised_for (the finding, the issue or the person's words that caused it, with where and when) in its front matter, then one line for each change (paragraph, what changed, which finding) and one line naming what did not change.`,
  voice: `${FRAME}

Turn the revised teaching into the script Miette speaks. Keep every sentence's meaning and add nothing. Spell out numbers and codes as they are said. Cut nothing a listener needs to follow.
Teaching:
{{draft}}`,
  glossary: `${FRAME}

From the revised teaching, list the terms it explains, one on each line: the term, then the sentence of the teaching that says what it is, copied exactly. A term with no such sentence is listed with "no defining sentence" so the teacher can add one. Do not write a definition of your own.
Teaching:
{{draft}}`,
  media: `${FRAME}

Brief the explainers for this teaching: what a short video, an infographic and an audio piece would show of it. For each: the one idea it shows, the paragraphs it draws on, and what its viewer can do after. Show nothing the teaching does not say.
Teaching:
{{draft}}`,
}
