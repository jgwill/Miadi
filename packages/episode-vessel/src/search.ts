/**
 * Full-text search across vessels (jgwill/Miadi#706).
 *
 * One function, two engines that must agree: ripgrep when it is on PATH, a
 * Node walk otherwise (a phone without rg, a test). Both read the same files:
 * the `TEXT_EXTENSIONS` set, at most `MAX_TEXT_BYTES` each, no dot-entries, no
 * symlinks, nothing a `.miadiignore` hides. Both walk each vessel depth-first
 * in byte order, so a capped result is the same first N hits from either one.
 *
 * The query is literal text, matched case-insensitively, one line at a time.
 * Measured 2026-09-27 on gaia: rg over the whole chronicle's text took 0.165 s,
 * so there is no index to keep fresh.
 */

import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { EpisodePathError } from "./errors.js"
import { MAX_TEXT_BYTES, TEXT_EXTENSIONS } from "./files.js"
import { MIADI_IGNORE_FILE, loadVesselIgnore, type VesselIgnore } from "./ignore.js"
import { parseEpisodeFolder, resolveChronicleRoot, type VesselOptions } from "./paths.js"

export const MAX_SEARCH_HITS = 200
/** Longer lines are cut, so one minified JSON line cannot flood a screen. */
export const MAX_HIT_LINE_CHARS = 400

export type SearchEngine = "rg" | "node"

export interface VesselHit {
  /** The episode folder name. */
  episodePath: string
  /** Path inside the vessel, `/`-separated. */
  file: string
  /** 1-based. */
  line: number
  text: string
}

export interface SearchOptions extends VesselOptions {
  /** Stop after this many hits (default `MAX_SEARCH_HITS`). */
  limit?: number
  /** `auto` (default) uses rg when it is on PATH. */
  engine?: "auto" | SearchEngine
  /** Search only these vessels (folder names). Default: every vessel. */
  episodes?: readonly string[]
}

export interface SearchResult {
  query: string
  hits: VesselHit[]
  /** More hits existed than `limit`. */
  truncated: boolean
  engine: SearchEngine
}

let ripgrepOnPath: boolean | undefined

export function hasRipgrep(): boolean {
  if (ripgrepOnPath === undefined) {
    ripgrepOnPath = spawnSync("rg", ["--version"], { stdio: "ignore" }).status === 0
  }
  return ripgrepOnPath
}

const byteOrder = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)

function vesselsIn(root: string, only?: readonly string[]): string[] {
  const names = only
    ? [...only]
    : fs
        .readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink())
        .map((entry) => entry.name)
  if (only) {
    for (const name of names) {
      if (!parseEpisodeFolder(name)) throw new EpisodePathError(`Not an episode folder: ${name}`)
      const stat = fs.lstatSync(path.join(root, name), { throwIfNoEntry: false })
      if (!stat || !stat.isDirectory()) throw new EpisodePathError(`Episode not found: ${name}`, "ENOENT")
    }
  }
  return names.filter((name) => parseEpisodeFolder(name) !== null).sort(byteOrder)
}

function cut(text: string): string {
  const line = text.replace(/\r?\n$/, "").replace(/\r$/, "")
  return line.length > MAX_HIT_LINE_CHARS ? `${line.slice(0, MAX_HIT_LINE_CHARS)}…` : line
}

function searchWithNode(
  root: string,
  vessels: string[],
  query: string,
  limit: number,
  ignoreFor: (vessel: string) => VesselIgnore,
): { hits: VesselHit[]; truncated: boolean } {
  const needle = query.toLowerCase()
  const hits: VesselHit[] = []

  for (const vessel of vessels) {
    const dir = path.join(root, vessel)
    const ignored = ignoreFor(vessel)
    const walk = (current: string): boolean => {
      const entries = fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => byteOrder(a.name, b.name))
      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue
        const absolute = path.join(current, entry.name)
        const relative = path.relative(dir, absolute).split(path.sep).join("/")
        if (entry.isDirectory()) {
          if (!ignored(`${relative}/`) && walk(absolute)) return true
          continue
        }
        if (!entry.isFile() || !TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue
        if (ignored(relative) || fs.statSync(absolute).size > MAX_TEXT_BYTES) continue
        const lines = fs.readFileSync(absolute, "utf8").split("\n")
        for (let index = 0; index < lines.length; index++) {
          if (!lines[index].toLowerCase().includes(needle)) continue
          if (hits.length === limit) return true
          hits.push({ episodePath: vessel, file: relative, line: index + 1, text: cut(lines[index]) })
        }
      }
      return false
    }
    if (walk(dir)) return { hits, truncated: true }
  }
  return { hits, truncated: false }
}

function searchWithRipgrep(
  root: string,
  vessels: string[],
  query: string,
  limit: number,
  ignoreFor: (vessel: string) => VesselIgnore,
): Promise<{ hits: VesselHit[]; truncated: boolean }> {
  const args = [
    "--json",
    "--fixed-strings",
    "--ignore-case",
    // .gitignore decides what git keeps, not what a reader sees: only
    // .miadiignore hides anything here, exactly as in the Node walk.
    "--no-ignore",
    "--sort", "path",
    "--max-filesize", `${MAX_TEXT_BYTES / 1024}K`,
    "--glob-case-insensitive",
    ...[...TEXT_EXTENSIONS].flatMap((extension) => ["--glob", `*${extension}`]),
  ]
  // The root file also goes to rg so it skips ignored folders instead of
  // reading them; every hit is still checked against both files below.
  if (fs.existsSync(path.join(root, MIADI_IGNORE_FILE))) args.push("--ignore-file", MIADI_IGNORE_FILE)
  args.push("--", query, ...vessels)

  return new Promise((resolve, reject) => {
    const child = spawn("rg", args, { cwd: root, stdio: ["ignore", "pipe", "pipe"] })
    const hits: VesselHit[] = []
    let truncated = false
    let pending = ""
    let stderr = ""

    const take = (raw: string): void => {
      if (truncated || !raw) return
      const event = JSON.parse(raw) as {
        type: string
        data?: { path?: { text?: string }; lines?: { text?: string }; line_number?: number }
      }
      if (event.type !== "match" || !event.data?.path?.text || event.data.lines?.text === undefined) return
      const [vessel, ...rest] = event.data.path.text.split("/")
      const file = rest.join("/")
      if (ignoreFor(vessel)(file)) return
      if (hits.length === limit) {
        truncated = true
        child.kill()
        return
      }
      hits.push({ episodePath: vessel, file, line: event.data.line_number ?? 0, text: cut(event.data.lines.text) })
    }

    child.stdout.setEncoding("utf8")
    child.stdout.on("data", (chunk: string) => {
      pending += chunk
      let newline = pending.indexOf("\n")
      while (newline !== -1) {
        take(pending.slice(0, newline))
        pending = pending.slice(newline + 1)
        newline = pending.indexOf("\n")
      }
    })
    child.stderr.setEncoding("utf8")
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk
    })
    child.on("error", reject)
    child.on("close", (code) => {
      take(pending)
      // 0: matches, 1: none. 2 with hits is a partial read (an unreadable
      // file); 2 without hits is a failure worth reporting.
      if (!truncated && code === 2 && hits.length === 0) {
        reject(new Error(`rg failed: ${stderr.trim() || "exit 2"}`))
        return
      }
      resolve({ hits, truncated })
    })
  })
}

/**
 * Search the text of every vessel (or of `options.episodes`) for `query`.
 * An empty query returns no hits.
 */
export async function searchVessels(query: string, options: SearchOptions = {}): Promise<SearchResult> {
  const root = resolveChronicleRoot(options.root)
  const limit = Math.max(0, options.limit ?? MAX_SEARCH_HITS)
  const wanted = options.engine ?? "auto"
  const engine: SearchEngine = wanted === "auto" ? (hasRipgrep() ? "rg" : "node") : wanted
  const needle = query.trim()
  if (!needle) return { query, hits: [], truncated: false, engine }

  const vessels = vesselsIn(root, options.episodes)
  const rules = new Map<string, VesselIgnore>()
  const ignoreFor = (vessel: string): VesselIgnore => {
    let rule = rules.get(vessel)
    if (!rule) {
      rule = loadVesselIgnore(root, path.join(root, vessel))
      rules.set(vessel, rule)
    }
    return rule
  }

  const found =
    engine === "rg"
      ? await searchWithRipgrep(root, vessels, needle, limit, ignoreFor)
      : searchWithNode(root, vessels, needle, limit, ignoreFor)
  return { query, hits: found.hits, truncated: found.truncated, engine }
}
