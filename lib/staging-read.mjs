// Reading `_staging_for_new_episodes` for the explorer host, and keeping an answer there
// (jgwill/Miadi#966). It takes the root as an argument, so the tests run it on a scratch folder.
//
// The rule on what is served: a file is served only if the walk below lists it. The walk does
// not follow a link, does not enter `.git` or a tool's folder, and lists only text in a few
// named formats. So a path from a request is never opened as given: it is looked up in the
// list, and then its real path has to be inside the folder.
//
// Server only. Plain ESM, so `node tests/explorer-host.test.mjs` reads it without a build.

import fs from "node:fs"
import path from "node:path"

export const STAGING_FOLDER = "_staging_for_new_episodes"
export const ANSWERS_FILE = "answers.jsonl"
/** An answer can be long: the longest dictated take is about this many characters. */
export const MAX_ANSWER_CHARS = 40_000

const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/
const TEXT_FILE = /\.(md|txt|ya?ml|json|jsonl|toml)$/i
/** Named for what it may hold, whatever its extension says. */
const NEVER_A_FILE = /(^\.env|\.env$|\.env\.|secret|credential|password|token|private[-_.]?key|\.pem$|\.key$)/i
/** Dot folders stay out, but for `.mia`, where the seat keeps its reading of the exploration. */
const NEVER_A_FOLDER = new Set(["node_modules", "__pycache__", "venv", "dist", "build"])
const MAX_FILE_BYTES = 1024 * 1024
const MAX_FILES = 400
const MAX_DEPTH = 8
/** A folder of the staging root that is not an exploration. */
const NOT_AN_EXPLORATION = new Set(["scripts"])

const isInside = (parent, child) => child === parent || child.startsWith(parent + path.sep)

/** The folder of one exploration, or null. Never a link, never outside the root. */
export function explorationDir(root, slug) {
  if (typeof slug !== "string" || !SLUG.test(slug) || NOT_AN_EXPLORATION.has(slug)) return null
  const dir = path.join(root, slug)
  try {
    const stat = fs.lstatSync(dir)
    if (stat.isSymbolicLink() || !stat.isDirectory()) return null
    return isInside(fs.realpathSync(root), fs.realpathSync(dir)) ? dir : null
  } catch {
    return null
  }
}

/** The text files of one exploration, as paths relative to its folder, sorted with its intent first. */
export function listFiles(dir) {
  const files = []
  const walk = (at, depth) => {
    if (depth > MAX_DEPTH || files.length >= MAX_FILES) return
    let entries
    try {
      entries = fs.readdirSync(at, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isSymbolicLink()) continue
      const full = path.join(at, entry.name)
      if (entry.isDirectory()) {
        if (NEVER_A_FOLDER.has(entry.name) || (entry.name.startsWith(".") && entry.name !== ".mia")) continue
        walk(full, depth + 1)
      } else if (entry.isFile()) {
        if (!TEXT_FILE.test(entry.name) || NEVER_A_FILE.test(entry.name) || entry.name.startsWith(".")) continue
        const relative = path.relative(dir, full).split(path.sep).join("/")
        if (relative === ANSWERS_FILE) continue
        let stat
        try {
          stat = fs.statSync(full)
        } catch {
          continue
        }
        if (stat.size <= MAX_FILE_BYTES) files.push({ path: relative, bytes: stat.size, modified: stat.mtimeMs })
      }
    }
  }
  walk(dir, 0)
  const rank = (p) => (p === "AGENTS.md" ? 0 : p === "README.md" ? 1 : p.includes("/") ? 3 : 2)
  return files.sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path))
}

/** One listed file's text, or null. The path from a request is only ever compared with the list. */
export function readListedFile(dir, relative) {
  if (typeof relative !== "string") return null
  const listed = listFiles(dir).find((f) => f.path === relative)
  if (!listed) return null
  const full = path.join(dir, ...relative.split("/"))
  try {
    if (!isInside(fs.realpathSync(dir), fs.realpathSync(full))) return null
    return fs.readFileSync(full, "utf8")
  } catch {
    return null
  }
}

/** The file that holds the intent: `AGENTS.md`, else the first Markdown, else the first file. */
export function intentFile(files) {
  return files.find((f) => f.path === "AGENTS.md") ?? files.find((f) => f.path === "README.md") ?? files.find((f) => /\.md$/i.test(f.path) && !f.path.includes("/")) ?? files[0] ?? null
}

const titleOf = (text) => /^#\s+(.+?)\s*$/m.exec(text)?.[1] ?? null

/** The first lines of the intent: the paragraph under a heading naming it, else the first paragraph after the title. */
export function intentOf(text, max = 240) {
  const lines = text.split(/\r?\n/)
  const at = lines.findIndex((l) => /^#{2,3}\s+.*intent/i.test(l))
  const start = at >= 0 ? at + 1 : lines.findIndex((l) => /^#\s/.test(l)) + 1
  const paragraph = []
  for (const line of lines.slice(start)) {
    const clean = line.replace(/^>\s?/, "").trim()
    if (!clean) {
      if (paragraph.length) break
      continue
    }
    if (/^#/.test(clean)) {
      if (paragraph.length) break
      continue
    }
    // The line that says who staged it is a fact, not the intent.
    if (at < 0 && /^Staged\b/i.test(clean)) continue
    paragraph.push(clean)
  }
  // The list shows words: a link's text, and emphasis without its marks.
  const joined = paragraph
    .join(" ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|`)([^*`]+?)\1/g, "$2")
  return joined.length > max ? `${joined.slice(0, max).trimEnd()}…` : joined
}

/** A heading's id: lowercase words, dashes, and a number when it repeats. */
function partId(title, used) {
  const base = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "part"
  let id = base
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`
  used.add(id)
  return id
}

/**
 * A file cut into the parts a person can answer: what comes before the first `## `, then one
 * part per `## ` heading. A fence is not cut. Anything that is not Markdown is one part.
 * @returns {{ id: string, title: string | null, text: string }[]}
 */
export function partsOf(text, relative) {
  if (!/\.md$/i.test(relative)) return [{ id: "whole", title: null, text }]
  const used = new Set()
  const parts = []
  let current = { id: "top", title: null, lines: [] }
  used.add("top")
  let fence = null
  for (const line of text.split(/\r?\n/)) {
    const opening = /^\s*(`{3,}|~{3,})/.exec(line)
    if (opening) {
      if (!fence) fence = opening[1][0]
      else if (opening[1][0] === fence) fence = null
    }
    const heading = fence ? null : /^##\s+(.+?)\s*$/.exec(line)
    if (heading) {
      parts.push(current)
      current = { id: partId(heading[1], used), title: heading[1], lines: [line] }
    } else {
      current.lines.push(line)
    }
  }
  parts.push(current)
  return parts.map((p) => ({ id: p.id, title: p.title, text: p.lines.join("\n").trim() })).filter((p) => p.text)
}

/** What the list shows for one exploration, or null when it holds nothing to read. */
export function summaryOf(root, slug) {
  const dir = explorationDir(root, slug)
  if (!dir) return null
  const files = listFiles(dir)
  const intent = intentFile(files)
  if (!intent) return null
  const text = readListedFile(dir, intent.path) ?? ""
  const staged = /^Staged\s+(.+?)[.,]/m.exec(text)?.[1] ?? null
  // Each folder's own issue is in chronicle-sessions; any other mention is only the first one it names.
  const answers = readAnswers(dir)
  const issue = /\b[\w.-]+\/chronicle-sessions#\d+\b/.exec(text)?.[0] ?? /\b[\w.-]+\/[\w.-]+#\d+\b/.exec(text)?.[0] ?? null
  return {
    slug,
    title: titleOf(text) ?? slug,
    intent: intentOf(text),
    staged,
    issue,
    modified: Math.max(...files.map((f) => f.modified)),
    files: files.length,
    answers: answers.length,
    unheard: answers.filter((a) => a.circle?.state !== "spoken").length,
  }
}

/** Every exploration, newest first. A folder starting with `.` or `_` is not one. */
export function listExplorations(root) {
  let entries
  try {
    entries = fs.readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((e) => e.isDirectory() && !e.isSymbolicLink())
    .map((e) => summaryOf(root, e.name))
    .filter(Boolean)
    .sort((a, b) => b.modified - a.modified)
}

/**
 * The answers kept in one folder, in the order given. The file only grows: a later line
 * `{ said: <at>, circle }` records that an answer was said in the circle after all. A line that
 * is neither is left out, and stays in the file.
 */
export function readAnswers(dir) {
  let raw
  try {
    raw = fs.readFileSync(path.join(dir, ANSWERS_FILE), "utf8")
  } catch {
    return []
  }
  const answers = []
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue
    let value
    try {
      value = JSON.parse(line)
    } catch {
      continue
    }
    if (value && typeof value.text === "string") answers.push(value)
    else if (value && typeof value.said === "string") {
      const answer = answers.find((a) => a.at === value.said)
      if (answer) answer.circle = value.circle
    }
  }
  return answers
}

/**
 * Keep one answer, exact: the words are written as given, with who and when, one JSON line.
 * @param {string} dir the exploration's folder
 * @param {object} answer
 */
export function appendAnswer(dir, answer) {
  fs.appendFileSync(path.join(dir, ANSWERS_FILE), `${JSON.stringify(answer)}\n`, { encoding: "utf8", mode: 0o664 })
}

/**
 * Whether an answer's fields can be kept, and the reason when they cannot.
 * @returns {string | null}
 */
export function answerProblem(dir, { file, part, text }) {
  if (typeof text !== "string" || !text.trim()) return "An answer needs words."
  if (text.length > MAX_ANSWER_CHARS) return `An answer holds at most ${MAX_ANSWER_CHARS} characters.`
  const content = readListedFile(dir, file)
  if (content === null) return "That file is not part of this exploration."
  if (!partsOf(content, file).some((p) => p.id === part)) return "That part is not in this file."
  return null
}
