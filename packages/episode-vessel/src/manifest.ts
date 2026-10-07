/**
 * `episode.yaml` — what a vessel says it is.
 *
 * A deliberately small reader: the handful of scalar keys a shelf needs, and no
 * YAML dependency. A vessel whose manifest is missing or unparseable still
 * appears, named from its folder — one unreadable manifest must never hide an
 * episode from the shelf.
 */

import fs from "node:fs"
import path from "node:path"
import { parseEpisodeFolder, resolveChronicleRoot, resolveEpisodeDir, assertEpisodePath, type VesselOptions } from "./paths.js"
import { audienceOf, type EpisodeAudience } from "./audience.js"

const MANIFEST_KEYS = new Set(["episode", "title", "slug", "date", "series", "status", "type", "goal", "audience", "cover"])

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

export function parseEpisodeManifest(source: string): EpisodeManifest {
  const parsed: Record<string, string | number> = {}
  let activeKey: string | null = null

  for (const line of String(source || "").split(/\r?\n/)) {
    const top = /^([A-Za-z][A-Za-z0-9_-]*):(?:\s*(.*))?$/.exec(line)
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
  hasManifest: boolean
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
