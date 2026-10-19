/**
 * `@miadi/companion-ui/node` — reads what the companion wrote, on the host that holds it.
 *
 * - Takes are capture bundles in the episode folder: `captures/<take>/capture.json`
 *   (`miadi.episode-capture.v1`) and `transcription_<take>_EN.txt` beside it. Only the
 *   descriptor and the transcript are read, never the audio and never a digest, so a
 *   room with twenty takes of twenty megabytes stays quick.
 * - Replies are the companion phone page's records, one JSON line per reply in
 *   `<state>/replies/<episode>.jsonl`, with the person's thumbs in
 *   `<state>/replies/feedback/<episode>.jsonl` (jgwill/miadi-orchestration-kit,
 *   `claude/mia-episode-companion/phone-capture`). Only id, take, text, seat, session,
 *   time, related cards and the thumb leave this module. The reply's origin (user, host,
 *   pane, cwd) and its loop record stay on the host.
 * - Forks are the episode's `branches/<name>/` folders that hold a brief: the trunk
 *   seat writes the brief when it forks a session to work a branch.
 *
 * Every reader answers an empty list when its folder or file is absent or unreadable.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import type { CompanionFeedback, CompanionRelated, CompanionReply, CompanionStep, CompanionTake } from "./thread.js"

const TAKE_ID = /^\d{12}$/
const EPISODE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

function readJson(file: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as unknown
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** The takes filed in one episode folder, oldest first. */
export function readCompanionTakes(episodeDir: string): CompanionTake[] {
  const captures = join(episodeDir, "captures")
  let names: string[]
  try {
    names = readdirSync(captures, { withFileTypes: true }).filter((e) => e.isDirectory() && TAKE_ID.test(e.name)).map((e) => e.name)
  } catch {
    return []
  }
  const takes: CompanionTake[] = []
  for (const id of names) {
    const folder = join(captures, id)
    const capture = readJson(join(folder, "capture.json"))
    const audio = (capture?.audio ?? null) as Record<string, unknown> | null
    const outputs = Array.isArray((capture?.transcription as Record<string, unknown> | undefined)?.outputs)
      ? ((capture!.transcription as Record<string, unknown>).outputs as Record<string, unknown>[])
      : []
    const english = outputs.find((o) => str(o.language)?.toLowerCase() === "en")
    const transcriptName = str(english?.filename) ?? `transcription_${id}_EN.txt`
    let text = ""
    try {
      text = readFileSync(join(folder, transcriptName.replace(/^.*\//, "")), "utf8").trim()
    } catch {
      text = ""
    }
    let at = str(capture?.storedAt) ?? ""
    if (!at) {
      try {
        at = statSync(folder).mtime.toISOString()
      } catch {
        at = ""
      }
    }
    const purpose = str(readJson(join(folder, "purpose.json"))?.purpose)
    const audioName = str(audio?.filename)
    const audioPath = str(audio?.relativePath) ?? (audioName ? `captures/${id}/${audioName}` : undefined)
    takes.push({
      id,
      at,
      text,
      ...(audioPath && !audioPath.includes("..") && audioPath.startsWith(`captures/${id}/`) ? { audioPath } : {}),
      ...(purpose ? { purpose } : {}),
    })
  }
  return takes.sort((a, b) => a.at.localeCompare(b.at))
}

/**
 * Where the companion phone page keeps its replies: `MIADI_PHONE_CAPTURE_STATE_DIR`,
 * else `$XDG_STATE_HOME/miadi-phone-capture`, else `~/.local/state/miadi-phone-capture`,
 * the same order the page itself reads, plus `/replies`.
 */
export function companionRepliesDir(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  const state = env.MIADI_PHONE_CAPTURE_STATE_DIR?.trim()
    || join(env.XDG_STATE_HOME?.trim() || join(home, ".local", "state"), "miadi-phone-capture")
  return join(state, "replies")
}

function jsonLines(file: string): Record<string, unknown>[] {
  let raw: string
  try {
    raw = readFileSync(file, "utf8")
  } catch {
    return []
  }
  const out: Record<string, unknown>[] = []
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue
    try {
      const value = JSON.parse(line) as unknown
      if (value && typeof value === "object") out.push(value as Record<string, unknown>)
    } catch {
      // a torn line
    }
  }
  return out
}

function related(value: unknown): CompanionRelated[] {
  if (!Array.isArray(value)) return []
  return value
    .map((r) => (r && typeof r === "object" ? (r as Record<string, unknown>) : {}))
    .map((r) => ({ label: str(r.label) ?? "", href: str(r.href) ?? "", kind: str(r.kind) }))
    .filter((r) => r.label && /^https?:\/\/\S+$/.test(r.href))
    .map((r) => (r.kind ? { label: r.label, href: r.href, kind: r.kind } : { label: r.label, href: r.href }))
}

/** One episode's replies with the person's latest thumb on each, oldest first. */
/** A reply's steps as the phone page keeps them (smcraft Spec 84), cleaned to what a board reads. */
function steps(value: unknown): CompanionStep[] {
  if (!Array.isArray(value)) return []
  const out: CompanionStep[] = []
  for (const raw of value.slice(0, 24)) {
    const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
    const say = str(s.say)
    if (!say) continue
    const step: CompanionStep = { say }
    const title = str(s.title)
    if (title) step.title = title
    const doc = str(s.doc)
    if (doc && doc.startsWith("/")) step.doc = doc
    const focus = str(s.focus)
    if (focus && focus.includes(":")) step.focus = focus
    if (Array.isArray(s.spotlight)) {
      const lit = s.spotlight.filter((x): x is string => typeof x === "string" && x.includes(":")).slice(0, 24)
      if (lit.length) step.spotlight = lit
    }
    const r = s.region as Record<string, unknown> | undefined
    if (r && [r.x, r.y, r.width, r.height].every((v) => typeof v === "number" && Number.isFinite(v)) && (r.width as number) > 0 && (r.height as number) > 0) {
      step.region = { x: r.x as number, y: r.y as number, width: r.width as number, height: r.height as number }
    }
    out.push(step)
  }
  return out
}

export function readCompanionReplies(repliesDir: string, episode: string): CompanionReply[] {
  if (!EPISODE_NAME.test(episode)) return []
  const thumbs = new Map<string, CompanionFeedback | "">()
  for (const entry of jsonLines(join(repliesDir, "feedback", `${episode}.jsonl`))) {
    const reply = str(entry.reply)
    const value = entry.value
    if (reply && (value === "up" || value === "down" || value === "")) thumbs.set(reply, value)
  }
  const replies: CompanionReply[] = []
  for (const r of jsonLines(join(repliesDir, `${episode}.jsonl`))) {
    const id = str(r.id)
    const text = str(r.text)
    const at = str(r.at)
    if (!id || !text || !at || (r.episode !== undefined && r.episode !== episode)) continue
    const origin = (r.origin && typeof r.origin === "object" ? r.origin : {}) as Record<string, unknown>
    const take = str(r.take)
    const cards = related(r.related)
    const thumb = thumbs.get(id)
    const walk = steps(r.steps)
    replies.push({
      id,
      take: take && TAKE_ID.test(take) ? take : null,
      text,
      seat: str(r.seat) ?? "",
      ...(str(origin.session) ? { session: str(origin.session)! } : {}),
      at,
      ...(cards.length ? { related: cards } : {}),
      ...(thumb ? { feedback: thumb } : {}),
      ...(walk.length ? { steps: walk } : {}),
    })
  }
  return replies.sort((a, b) => a.at.localeCompare(b.at))
}

export interface CompanionFork {
  /** The branch folder's name: `plot-threads`. */
  name: string
  /** Its files, relative to the episode folder, the brief first. */
  brief: string
  /** The latest report, when the fork returned one. */
  report?: string
}

/** The forks the companion drove, read from the episode's `branches/<name>/` folders that hold a brief. */
export function readCompanionForks(episodeDir: string): CompanionFork[] {
  const branches = join(episodeDir, "branches")
  if (!existsSync(branches)) return []
  const forks: CompanionFork[] = []
  let names: string[]
  try {
    names = readdirSync(branches, { withFileTypes: true }).filter((e) => e.isDirectory() && EPISODE_NAME.test(e.name)).map((e) => e.name)
  } catch {
    return []
  }
  const byNumber = (prefix: string) => (a: string, b: string) => {
    const n = (name: string) => Number(new RegExp(`^${prefix}(?:-(\\d+))?\\.md$`).exec(name)?.[1] ?? 1)
    return n(a) - n(b)
  }
  for (const name of names.sort()) {
    let files: string[]
    try {
      files = readdirSync(join(branches, name))
    } catch {
      continue
    }
    const briefs = files.filter((f) => /^brief(?:-\d+)?\.md$/.test(f)).sort(byNumber("brief"))
    if (briefs.length === 0) continue
    const reports = files.filter((f) => /^report(?:-\d+)?\.md$/.test(f)).sort(byNumber("report"))
    forks.push({
      name,
      brief: `branches/${name}/${briefs[0]}`,
      ...(reports.length ? { report: `branches/${name}/${reports.at(-1)}` } : {}),
    })
  }
  return forks
}
