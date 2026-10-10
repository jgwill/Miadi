/**
 * `episode.yaml` — what a vessel says it is.
 *
 * A deliberately small reader: the handful of scalar keys a shelf needs, the
 * three string lists a room needs, and no YAML dependency. A vessel whose
 * manifest is missing or unparseable still appears, named from its folder —
 * one unreadable manifest must never hide an episode from the shelf.
 */

import fs from "node:fs"
import path from "node:path"
import { parseEpisodeFolder, resolveChronicleRoot, resolveEpisodeDir, assertEpisodePath, type VesselOptions } from "./paths.js"
import { audienceOf, type EpisodeAudience } from "./audience.js"

const MANIFEST_KEYS = new Set(["episode", "title", "slug", "date", "series", "status", "type", "goal", "audience", "cover"])

/**
 * The string lists a room reads. `issue_refs` is the hand-written spelling and
 * `references` is what mkepisode writes; both are the same claim.
 */
const LIST_KEYS = new Set(["issue_refs", "references", "source_paths"] as const)
type ListKey = "issue_refs" | "references" | "source_paths"

const isListKey = (key: string): key is ListKey => LIST_KEYS.has(key as ListKey)

export interface EpisodeManifest {
  episode?: number | string
  title?: string
  slug?: string
  date?: string
  series?: string
  status?: string
  type?: string
  goal?: string
  audience?: string
  /** The cover image, vessel-relative (jgwill/Miadi#743). */
  cover?: string
  issue_refs?: string[]
  references?: string[]
  source_paths?: string[]
}

function unquoteYamlScalar(value: string): string {
  const trimmed = String(value || "").trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed) as string
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'")
  }
  return trimmed.replace(/\s+#.*$/, "").trim()
}

const QUOTED_ITEM = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s*(?:#.*)?$/

/** True when a double-quoted line ends in an escaped line break (an odd run of `\`). */
const escapesLineBreak = (text: string) => /(?:^|[^\\])(?:\\\\)*\\$/.test(text)

/**
 * Fold a scalar written over several lines, as YAML does: a line break between
 * two lines is one space, an empty line is a newline, and inside double quotes
 * a `\` at the end of a line joins the two lines with nothing between them.
 */
function foldLines(lines: string[], doubleQuoted: boolean): string {
  let text = lines[0].trim()
  let newlines = 0
  for (const raw of lines.slice(1)) {
    const line = raw.trim()
    if (!line) {
      newlines++
      continue
    }
    if (doubleQuoted && newlines === 0 && escapesLineBreak(text)) text = text.slice(0, -1) + line
    else text = `${text}${newlines ? (doubleQuoted ? "\\n" : "\n").repeat(newlines) : " "}${line}`
    newlines = 0
  }
  return text
}

/**
 * One list item as a string, or null when it is not a string: a map entry
 * (`- user: jgi`), a nested collection, or an empty item opening a block.
 * `lines[0]` is what follows the dash; the rest are the item's continuation lines.
 */
function listItem(lines: string[]): string | null {
  const first = lines[0].trim()
  if (!first || first.startsWith("#")) return null
  if (first.startsWith('"') || first.startsWith("'")) {
    const quoted = QUOTED_ITEM.exec(foldLines(lines, first.startsWith('"')))
    return quoted ? unquoteYamlScalar(quoted[1]) || null : null
  }
  const withoutComment = first.replace(/\s+#.*$/, "")
  if (/^[[{|>&*!]/.test(withoutComment) || /^[^:]*:(\s|$)/.test(withoutComment)) return null
  // A plain scalar ends at a comment, so lines after one are not part of it.
  const plain: string[] = []
  for (const line of lines) {
    const kept = line.replace(/(^|\s+)#.*$/, "")
    plain.push(kept)
    if (kept !== line) break
  }
  return foldLines(plain, false).trim() || null
}

/** `[a, "b, c", 'd']` → its string items; null when the value is not a flow list. */
function flowList(raw: string): string[] | null {
  const match = /^\[(.*)\]\s*(?:#.*)?$/.exec(raw.trim())
  if (!match) return null
  const items: string[] = []
  let current = ""
  let quote: string | null = null
  for (let i = 0; i < match[1].length; i++) {
    const char = match[1][i]
    if (quote) {
      current += char
      if (char === "\\" && quote === '"') current += match[1][++i] ?? ""
      else if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
      current += char
    } else if (char === ",") {
      items.push(current)
      current = ""
    } else {
      current += char
    }
  }
  items.push(current)
  return items.map((item) => listItem([item])).filter((item): item is string => item !== null)
}

export function parseEpisodeManifest(source: string): EpisodeManifest {
  const parsed: Record<string, string | number | string[]> = {}
  let activeKey: string | null = null
  let listKey: ListKey | null = null
  // The block list item being read: its dash's column and its lines so far.
  let item: { indent: number; lines: string[] } | null = null

  const closeItem = () => {
    if (item && listKey) {
      const value = listItem(item.lines)
      if (value !== null) (parsed[listKey] as string[]).push(value)
    }
    item = null
  }

  for (const line of String(source || "").split(/\r?\n/)) {
    if (listKey) {
      const indent = line.length - line.trimStart().length
      // Blank lines and lines indented past the dash belong to the item.
      if (item && (!line.trim() || indent > item.indent)) {
        item.lines.push(line)
        continue
      }
      if (!line.trim() || /^\s*#/.test(line)) continue
      const dash = /^(\s*)-(?:\s+(.*))?$/.exec(line)
      if (dash) {
        closeItem()
        item = { indent: dash[1].length, lines: [dash[2] ?? ""] }
        continue
      }
      closeItem()
      // Anything else indented is nested under the key, not a list item.
      if (/^\s/.test(line)) continue
      listKey = null
    }

    const top = /^([A-Za-z][A-Za-z0-9_-]*):(?:\s*(.*))?$/.exec(line)
    if (top && isListKey(top[1])) {
      activeKey = null
      const rest = (top[2] || "").trim()
      const flow = flowList(rest)
      parsed[top[1]] = flow ?? []
      // A list key with a scalar value is not a list; it stays empty.
      listKey = flow === null && (!rest || rest.startsWith("#")) ? top[1] : null
      continue
    }
    if (top) {
      activeKey = MANIFEST_KEYS.has(top[1]) ? top[1] : null
      if (activeKey) parsed[activeKey] = unquoteYamlScalar(top[2] || "")
      continue
    }
    if (activeKey && /^\s{2,}\S/.test(line) && !/^\s*-\s/.test(line)) {
      const continuation = unquoteYamlScalar(line)
      if (continuation && continuation !== ">-" && continuation !== "|-") {
        parsed[activeKey] = `${parsed[activeKey] || ""} ${continuation}`.trim()
      }
    } else if (line.trim()) {
      activeKey = null
    }
  }
  closeItem()

  if (parsed.episode !== undefined && /^\d+$/.test(String(parsed.episode))) {
    parsed.episode = Number.parseInt(String(parsed.episode), 10)
  }
  return parsed as EpisodeManifest
}

function titleFromSlug(slug: string): string {
  return slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export interface EpisodeSummary {
  episodePath: string
  date: string
  number: number
  numberLabel: string
  slug: string
  title: string
  goal: string
  status: string
  type: string
  series?: string
  /** Who the episode is for (`./audience.ts`); `public` unless the manifest says `community`. */
  audience: EpisodeAudience
  /** The cover image named in `episode.yaml`, vessel-relative. */
  cover?: string
  /**
   * What the episode came from: `issue_refs` then `references`, in that order,
   * each item once. `owner/repo#n` items resolve through `issueUrl`.
   */
  references: string[]
  /** `source_paths`, as the manifest lists them. */
  sourcePaths: string[]
  hasManifest: boolean
}

const ISSUE_REF = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/

/** `owner/repo#n` → its GitHub issue URL; null for any other reference. */
export function issueUrl(ref: string): string | null {
  const match = ISSUE_REF.exec(String(ref ?? "").trim())
  return match ? `https://github.com/${match[1]}/issues/${match[2]}` : null
}

export function readEpisodeSummary(episodePath: string, options: VesselOptions = {}): EpisodeSummary {
  const folder = assertEpisodePath(episodePath)
  const { dir } = resolveEpisodeDir(episodePath, options)
  const manifestPath = path.join(dir, "episode.yaml")
  let manifest: EpisodeManifest = {}
  let manifestSource = ""
  if (fs.existsSync(manifestPath) && fs.lstatSync(manifestPath).isFile()) {
    manifestSource = fs.readFileSync(manifestPath, "utf8")
    manifest = parseEpisodeManifest(manifestSource)
  }

  const number = typeof manifest.episode === "number" ? manifest.episode : folder.number
  return {
    ...folder,
    number,
    numberLabel: String(number).padStart(3, "0"),
    title: manifest.title || titleFromSlug(folder.slug),
    goal: manifest.goal || "",
    status: manifest.status || (manifestSource ? "present" : "manifest missing"),
    type: manifest.type || "chronicle-episode",
    date: manifest.date || folder.date,
    ...(manifest.series ? { series: manifest.series } : {}),
    audience: audienceOf(manifest.audience),
    ...(typeof manifest.cover === "string" && manifest.cover ? { cover: manifest.cover } : {}),
    references: [...new Set([...(manifest.issue_refs ?? []), ...(manifest.references ?? [])])],
    sourcePaths: [...(manifest.source_paths ?? [])],
    hasManifest: Boolean(manifestSource),
  }
}

/** Every vessel on the shelf, newest first. */
export function listEpisodes(options: VesselOptions = {}): EpisodeSummary[] {
  const root = resolveChronicleRoot(options.root)
  const episodes: EpisodeSummary[] = []
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !parseEpisodeFolder(entry.name)) continue
    try {
      episodes.push(readEpisodeSummary(entry.name, { root }))
    } catch {
      // One unreadable vessel must not hide the shelf.
    }
  }
  return episodes.sort(
    (left, right) =>
      String(right.date).localeCompare(String(left.date)) ||
      right.number - left.number ||
      left.title.localeCompare(right.title),
  )
}
