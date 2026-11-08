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

/** Every teaching in the chronicle (`<root>/<episode>/teachings/<slug>.md`), newest first. A link is never followed. */
export function listTeachings(chronicleRoot: string): Teaching[] {
  const found: Teaching[] = []
  let episodes: string[] = []
  try {
    episodes = readdirSync(chronicleRoot)
  } catch {
    return found
  }
  for (const episode of episodes) {
    if (!EPISODE_FOLDER.test(episode)) continue
    const dir = join(chronicleRoot, episode, TEACHINGS_FOLDER)
    if (!isDir(dir)) continue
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
  }
  return found.sort((a, b) => b.modified - a.modified || a.slug.localeCompare(b.slug))
}

/** One teaching by its episode (number or folder name) and slug, or null. */
export function findTeaching(chronicleRoot: string, episode: string | number, slug: string): Teaching | null {
  if (!SLUG.test(slug)) return null
  const wanted = String(episode)
  return (
    listTeachings(chronicleRoot).find(
      (t) => t.slug === slug && (t.episode === wanted || (t.episodeNumber !== undefined && String(t.episodeNumber) === wanted.replace(/^0+/, ""))),
    ) ?? null
  )
}

export type TeachingRequest = {
  at: string
  person: { id: string; name: string }
  /** What the person wants explained, exactly as written. */
  question: string
  /** Addresses the person named (an episode, an inquiry, a review), as given. */
  about: string[]
}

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

/** Append the request's line to `<episodeDir>/teachings/requests.jsonl` and answer the file's path. */
export function keepTeachingRequest(episodeDir: string, request: TeachingRequest & Record<string, unknown>): string {
  const dir = join(episodeDir, TEACHINGS_FOLDER)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const file = join(dir, REQUESTS_FILE)
  appendFileSync(file, `${JSON.stringify(request)}\n`)
  return file
}

/** The requests kept in an episode, oldest first. A line that does not parse is skipped. */
export function readTeachingRequests(episodeDir: string): TeachingRequest[] {
  const file = join(episodeDir, TEACHINGS_FOLDER, REQUESTS_FILE)
  if (!existsSync(file)) return []
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as TeachingRequest]
      } catch {
        return []
      }
    })
}
