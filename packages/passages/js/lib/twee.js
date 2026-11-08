"use strict"

/**
 * twee.js — the Twee 3 surface shared by `passages sketch` and `passages validate`.
 *
 * Emission and parsing live together on purpose: the stamp a sketch writes and
 * the stamp a validation reads are one format, and splitting them is how the two
 * drift apart.
 *
 * Harlowe-safety is a hard constraint here, not a style. Harlowe parses every
 * passage's text as its own markup — including inside HTML comments — so the
 * provenance stamp uses hyphenated attribute names and carries no `_`, `$`,
 * `(`, `[`, `{`, `//`, `''` or leading `*`. See the collision table in the
 * `miadi-chronicle-to-twine` skill; ep044 and ep014 both paid for it.
 */

const STAMP_PREFIX = "passages-sketch"
const STAMP_RE = new RegExp(`<!--\\s*${STAMP_PREFIX}\\s+([^>]*?)-->`)
const UNSTAMPED = "unstamped"

/** Parse `key=value key=value` where values are non-space runs. */
function parseStampAttributes(text) {
  const attributes = {}
  for (const match of text.matchAll(/([a-z][a-z0-9-]*)=(\S+)/g)) {
    attributes[match[1]] = match[2]
  }
  return attributes
}

function formatStamp(fields) {
  const parts = [STAMP_PREFIX]
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === "") continue
    parts.push(`${key}=${String(value).replace(/\s+/g, "-")}`)
  }
  return `<!-- ${parts.join(" ")} -->`
}

/**
 * Neutralize Harlowe's sigils in text that is being carried through verbatim
 * from a vessel file. Verbatim markup (backticks) is the remedy the skill names
 * for code-like tokens; whole-paragraph escaping is explicitly NOT done, because
 * escaping globally destroys the prose the vessel authored.
 */
function harloweSafeInline(text) {
  return String(text)
    .replace(/`/g, "'")
    .replace(/([A-Za-z0-9])_([A-Za-z0-9])/g, "$1-$2")
    .replace(/\$([A-Za-z])/g, "USD $1")
}

/** A passage name that can never collide with Harlowe markup or a link arrow. */
function passageName(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function link(label, target) {
  return `[[${label}->${target}]]`
}

/** Emit one passage: header, stamp line, body. */
function renderPassage({ name, tags = [], stamp, body }) {
  const header = tags.length > 0 ? `:: ${name} [${tags.join(" ")}]` : `:: ${name}`
  const lines = [header]
  if (stamp) lines.push(formatStamp(stamp))
  lines.push("", String(body).trimEnd(), "")
  return lines.join("\n")
}

const HEADER_RE = /^::\s+([^[\]{}]+?)(?:\s+\[([^\]]*)\])?(?:\s+\{.*\})?\s*$/

/**
 * Parse a .twee document into passages with their tags, stamps and links.
 * Deliberately tolerant: it must be able to read a hand-authored book that
 * carries no stamps at all, because reporting that fact is the point.
 */
function parseTwee(text) {
  const passages = []
  let current = null
  for (const line of String(text).split(/\r?\n/)) {
    if (line.startsWith(":: ")) {
      const match = HEADER_RE.exec(line)
      const name = match ? match[1].trim() : line.slice(3).trim()
      const tags = match && match[2] ? match[2].trim().split(/\s+/).filter(Boolean) : []
      current = { name, tags, bodyLines: [] }
      passages.push(current)
      continue
    }
    if (current) current.bodyLines.push(line)
  }
  for (const passage of passages) {
    passage.body = passage.bodyLines.join("\n")
    delete passage.bodyLines
    const stampMatch = STAMP_RE.exec(passage.body)
    passage.stamp = stampMatch ? parseStampAttributes(stampMatch[1]) : undefined
    passage.links = extractLinks(passage.body)
  }
  const storyData = passages.find((passage) => passage.name === "StoryData")
  let start
  if (storyData) {
    try {
      start = JSON.parse(storyData.body.trim()).start
    } catch {
      start = undefined
    }
  }
  return { passages, start, storyData }
}

const SPECIAL = new Set(["StoryTitle", "StoryData", "StoryAuthor", "StorySubtitle"])

function isSpecial(passage) {
  return SPECIAL.has(passage.name) || passage.tags.includes("stylesheet") || passage.tags.includes("script")
}

/** Every internal link target in a passage body, in source order. */
function extractLinks(body) {
  const targets = []
  for (const match of String(body).matchAll(/\[\[([^\]]+)\]\]/g)) {
    const inner = match[1]
    let target
    if (inner.includes("->")) target = inner.slice(inner.indexOf("->") + 2)
    else if (inner.includes("<-")) target = inner.slice(0, inner.indexOf("<-"))
    else if (inner.includes("|")) target = inner.slice(inner.indexOf("|") + 1)
    else target = inner
    targets.push(target.trim())
  }
  return targets
}

/**
 * Walk every internal link from `start`, reporting dangling targets and any
 * passage no reader can reach. PARITY ALWAYS's structural half: a choice nobody
 * can take, and a page nobody can reach, are both broken books.
 */
function walkGraph({ passages, start }) {
  const walkable = passages.filter((passage) => !isSpecial(passage))
  const byName = new Map(walkable.map((passage) => [passage.name, passage]))
  const dangling = []
  for (const passage of walkable) {
    for (const target of passage.links) {
      if (!byName.has(target)) dangling.push({ from: passage.name, target })
    }
  }
  const reached = new Set()
  const entry = start && byName.has(start) ? start : walkable[0] && walkable[0].name
  const queue = entry ? [entry] : []
  while (queue.length > 0) {
    const name = queue.shift()
    if (reached.has(name)) continue
    reached.add(name)
    const passage = byName.get(name)
    if (!passage) continue
    for (const target of passage.links) if (!reached.has(target) && byName.has(target)) queue.push(target)
  }
  const unreachable = walkable.filter((passage) => !reached.has(passage.name)).map((passage) => passage.name)
  return { entry, dangling, unreachable, walkableCount: walkable.length, reachedCount: reached.size }
}

/**
 * Report — never silently rewrite — text that will collide with Harlowe markup.
 *
 * Vessel prose is carried through verbatim: a read-only projection that edits
 * its source is no longer a projection. So the tool cannot apply the skill's
 * "choose a remedy per token" rule, which is a human judgement. It emits the
 * prose as written and hands back the list of tokens a human must resolve.
 */
const KNOWN_MACROS = new Set([
  "a", "align", "append", "background", "click", "css", "display", "else", "else-if", "elseif",
  "enchant", "event", "for", "goto", "hidden", "history", "hook", "if", "link", "link-goto",
  "link-reveal", "live", "num", "print", "prompt", "put", "random", "replace", "set", "show",
  "text-colour", "text-color", "text-style", "transition", "unless", "until", "verbatim",
  "visited", "either", "count", "datamap", "dataset", "move", "str", "cond",
])

function scanHarloweCollisions(text) {
  // Passage headers, stamps, links and URLs are structure, not prose: a passage
  // NAME may legally carry underscores. Only body prose can collide.
  const stripped = String(text)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/^::[^\n]*$/gm, " ")
    .replace(/\[\[[^\]]*\]\]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/`[^`]*`/g, " ")
  const found = []
  const add = (kind, token) => {
    if (!found.some((entry) => entry.kind === kind && entry.token === token)) found.push({ kind, token })
  }
  for (const match of stripped.matchAll(/(?:^|[^\w`])(_[A-Za-z][\w]*|[A-Za-z][\w]*_[\w]+)/g)) {
    add("temp-variable", match[1])
  }
  for (const match of stripped.matchAll(/\$[A-Za-z][\w]*/g)) add("story-variable", match[0])
  for (const match of stripped.matchAll(/\(([a-z][a-z0-9-]*):[ \t]/g)) {
    add(KNOWN_MACROS.has(match[1]) ? "macro-call-known" : "macro-call-unknown", `(${match[1]}:`)
  }
  for (const match of stripped.matchAll(/\|[A-Za-z][\w]*>\[|\]<[A-Za-z][\w]*\|/g)) add("named-hook", match[0])
  for (const sigil of ["//", "''", "~~", "==", "^^"]) {
    const pattern = new RegExp(`${sigil.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\s]`, "g")
    for (const match of stripped.matchAll(pattern)) add("inline-styling", match[0])
  }
  return found
}

module.exports = {
  scanHarloweCollisions,
  STAMP_PREFIX,
  STAMP_RE,
  UNSTAMPED,
  formatStamp,
  parseStampAttributes,
  harloweSafeInline,
  passageName,
  link,
  renderPassage,
  parseTwee,
  extractLinks,
  walkGraph,
  isSpecial,
}
