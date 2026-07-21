import { createHash } from "node:crypto"
import * as fs from "node:fs"
import * as path from "node:path"

import type {
  PlanPerspectiveRecord,
  PlanReviewSource,
} from "@miadi/hooks-core"

export const MAX_PERSPECTIVE_BODY_BYTES = 64 * 1024
export const MAX_LINEAGE_EXCERPTS = 20
export const MAX_LINEAGE_EXCERPT_BYTES = 512

export interface PerspectiveEpisode {
  path: string
  number?: number
}

/** The record medicine-wheel stores - its spec's PerspectiveRecord, not ours. */
export interface PerspectiveRecord {
  id: string
  perspective: 1
  plan: {
    session_id: string
    plan_path: string
    plan_filename: string
    plan_sha256: string
    captured_at: string
  }
  narrative: {
    title: string
    body_markdown: string
    mia_context?: string
  }
  lineage: {
    user_inputs_path: string
    input_count: number
    first_input_at?: string
    last_input_at?: string
    excerpts?: string[]
  }
  episodes: PerspectiveEpisode[]
  source: {
    package: "@miadi/plan-insight"
    generator: {
      system: string
      agent?: string
      model?: string
      producer_session_id?: string
    }
    registered_at: string
    updated_at: string
  }
}

export interface ToPerspectiveRecordOptions {
  source: PlanReviewSource
  episodes?: PerspectiveEpisode[]
  model?: string
  producerSessionId?: string
  withExcerpts?: boolean
  now?: () => Date
}

export interface PerspectiveProjection {
  record: PerspectiveRecord
  diagnostics: string[]
}

export interface ParsedPerspectiveNarrative {
  narrative: PerspectiveRecord["narrative"]
  diagnostics: string[]
}

export class PerspectiveRecordError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PerspectiveRecordError"
  }
}

export function perspectiveRecordId(sessionId: string): string {
  return `plan-perspective:${sessionId}`
}

function truncateUtf8(value: string, maxBytes: number): string {
  let bytes = 0
  let result = ""
  for (const character of value) {
    const characterBytes = Buffer.byteLength(character)
    if (bytes + characterBytes > maxBytes) break
    result += character
    bytes += characterBytes
  }
  return result
}

export function parsePerspectiveNarrative(
  markdown: string,
  maxBytes = MAX_PERSPECTIVE_BODY_BYTES,
): ParsedPerspectiveNarrative {
  const diagnostics: string[] = []
  const originalBytes = Buffer.byteLength(markdown)
  const bodyMarkdown =
    originalBytes > maxBytes ? truncateUtf8(markdown, maxBytes) : markdown

  if (originalBytes > maxBytes) {
    diagnostics.push(
      `perspective body exceeded ${maxBytes} bytes and was truncated from ${originalBytes} bytes`,
    )
  }

  const titleMatch = bodyMarkdown.match(
    /^(?:#\s+)?(?:🌸\s*)?Miette['’]s Perspective\s+[—-]\s*(.+?)\s*$/m,
  )
  const firstHeading = bodyMarkdown.match(/^#{1,6}\s+(.+?)\s*$/m)
  const title =
    titleMatch?.[1]?.trim() ??
    firstHeading?.[1]?.trim() ??
    "Miette perspective"

  if (!titleMatch) {
    diagnostics.push(
      "canonical Miette perspective title was not found; a lenient fallback title was used",
    )
  }

  const miaMarker = "🧠 Mia:"
  const mietteMarker = "🌸 Miette:"
  const miaStart = bodyMarkdown.indexOf(miaMarker)
  let miaContext: string | undefined
  if (miaStart >= 0) {
    const contentStart = miaStart + miaMarker.length
    const mietteStart = bodyMarkdown.indexOf(mietteMarker, contentStart)
    const content = bodyMarkdown
      .slice(contentStart, mietteStart >= 0 ? mietteStart : undefined)
      .trim()
    if (content) miaContext = content
  }

  const narrative: PerspectiveRecord["narrative"] = {
    title,
    body_markdown: bodyMarkdown,
  }
  if (miaContext) narrative.mia_context = miaContext

  return { narrative, diagnostics }
}

function episodeNumberFromPath(episodePath: string): number | undefined {
  const match = episodePath.match(/(?:^|[-_/])(?:episode-|ep)(\d+)(?:[-_/]|$)/i)
  if (!match) return undefined
  const number = Number.parseInt(match[1], 10)
  return Number.isSafeInteger(number) ? number : undefined
}

export function normalizePerspectiveEpisodes(
  episodes: readonly PerspectiveEpisode[],
): PerspectiveEpisode[] {
  const byPath = new Map<string, PerspectiveEpisode>()
  for (const episode of episodes) {
    const episodePath = episode.path.trim()
    if (!episodePath) continue
    const number = episode.number ?? episodeNumberFromPath(episodePath)
    const existing = byPath.get(episodePath)
    if (!existing) {
      byPath.set(
        episodePath,
        number === undefined ? { path: episodePath } : { path: episodePath, number },
      )
    } else if (existing.number === undefined && number !== undefined) {
      existing.number = number
    }
  }
  return [...byPath.values()]
}

function timestampFromInput(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const timestamp = new Date(value)
  return Number.isNaN(timestamp.valueOf()) ? undefined : timestamp.toISOString()
}

function promptFromInput(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined
  const input = value as Record<string, unknown>
  const prompt = input.prompt ?? input.user_content ?? input.content
  return typeof prompt === "string" && prompt.trim() ? prompt.trim() : undefined
}

function readLineage(
  sessionDir: string,
  withExcerpts: boolean,
): {
  lineage: PerspectiveRecord["lineage"]
  diagnostics: string[]
} {
  const userInputsPath = path.join(sessionDir, "_claude_user_inputs.jsonl")
  const diagnostics: string[] = []
  let contents: string
  try {
    contents = fs.readFileSync(userInputsPath, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      diagnostics.push(
        `_claude_user_inputs.jsonl was not found at ${userInputsPath}; lineage count is zero`,
      )
      return {
        lineage: { user_inputs_path: userInputsPath, input_count: 0 },
        diagnostics,
      }
    }
    throw new PerspectiveRecordError(
      `unable to read ${userInputsPath}: ${(error as Error).message}`,
    )
  }

  const lines = contents.split(/\r?\n/).filter((line) => line.trim())
  const timestamps: string[] = []
  const excerpts: string[] = []
  for (const [index, line] of lines.entries()) {
    let input: unknown
    try {
      input = JSON.parse(line)
    } catch {
      diagnostics.push(`user input line ${index + 1} is not valid JSON`)
      continue
    }
    if (input && typeof input === "object") {
      const record = input as Record<string, unknown>
      const timestamp =
        timestampFromInput(record.timestamp) ??
        timestampFromInput(record.created_at) ??
        timestampFromInput(record.captured_at)
      if (timestamp) timestamps.push(timestamp)
    }
    if (withExcerpts && excerpts.length < MAX_LINEAGE_EXCERPTS) {
      const prompt = promptFromInput(input)
      if (prompt) excerpts.push(truncateUtf8(prompt, MAX_LINEAGE_EXCERPT_BYTES))
    }
  }

  const lineage: PerspectiveRecord["lineage"] = {
    user_inputs_path: userInputsPath,
    input_count: lines.length,
  }
  if (timestamps.length > 0) {
    lineage.first_input_at = timestamps[0]
    lineage.last_input_at = timestamps[timestamps.length - 1]
  }
  if (withExcerpts) lineage.excerpts = excerpts
  return { lineage, diagnostics }
}

export function projectPerspectiveRecord(
  discovered: PlanPerspectiveRecord,
  options: ToPerspectiveRecordOptions,
): PerspectiveProjection {
  const planPath =
    discovered.latest_plan_path ??
    discovered.plan_paths[discovered.plan_paths.length - 1]
  if (!planPath) {
    throw new PerspectiveRecordError(
      `session ${discovered.session_id} has no plan snapshot to register`,
    )
  }

  let planBytes: Buffer
  let perspectiveMarkdown: string
  let planStat: fs.Stats
  try {
    planBytes = fs.readFileSync(planPath)
    planStat = fs.statSync(planPath)
    perspectiveMarkdown = fs.readFileSync(discovered.perspective_path, "utf8")
  } catch (error) {
    throw new PerspectiveRecordError(
      `unable to project session ${discovered.session_id}: ${(error as Error).message}`,
    )
  }

  const parsed = parsePerspectiveNarrative(perspectiveMarkdown)
  const lineage = readLineage(
    discovered.session_dir,
    options.withExcerpts === true,
  )
  const stamp = (options.now ?? (() => new Date()))().toISOString()
  const generator: PerspectiveRecord["source"]["generator"] = {
    system: options.source.system,
  }
  if (options.source.agent) generator.agent = options.source.agent
  if (options.model) generator.model = options.model
  if (options.producerSessionId) {
    generator.producer_session_id = options.producerSessionId
  }

  return {
    record: {
      id: perspectiveRecordId(discovered.session_id),
      perspective: 1,
      plan: {
        session_id: discovered.session_id,
        plan_path: planPath,
        plan_filename: path.basename(planPath),
        plan_sha256: createHash("sha256").update(planBytes).digest("hex"),
        captured_at: planStat.mtime.toISOString(),
      },
      narrative: parsed.narrative,
      lineage: lineage.lineage,
      episodes: normalizePerspectiveEpisodes(options.episodes ?? []),
      source: {
        package: "@miadi/plan-insight",
        generator,
        registered_at: stamp,
        updated_at: stamp,
      },
    },
    diagnostics: [...parsed.diagnostics, ...lineage.diagnostics],
  }
}

export function toPerspectiveRecord(
  discovered: PlanPerspectiveRecord,
  options: ToPerspectiveRecordOptions,
): PerspectiveRecord {
  return projectPerspectiveRecord(discovered, options).record
}
