/**
 * Exit codes: 0 ok, 1 operational error, 2 usage or resolution error.
 *
 * Kept as a function rather than a script so the CLI is testable without
 * spawning a process — the same split `@miadi/composition` and `inquiry-weave`
 * use.
 */

import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { adviseCorrections } from "./corrections.js"
import { readCompositionTexts, type TranscriptionReading } from "./reading.js"

export interface CliStreams {
  out: (line: string) => void
  err: (line: string) => void
}

export interface RunCliOptions {
  streams?: CliStreams
  env?: NodeJS.ProcessEnv
}

const USAGE = `transcription — read a composition's transcriptions by form and intent

  transcription read    <composition-dir>   read every texts[] entry: form, intent, segments, route
  transcription segments <composition-dir>  print the segments of each transcription
  transcription advise  <composition-dir>   print only the semantic-correction advisory

options
  --index <n>    read only the texts[] entry at this index
  --json         machine-readable output
  --full         print full segment text rather than a gist

This reads a composition. It never writes one.
`

export async function runCli(argv: string[], options: RunCliOptions = {}): Promise<number> {
  const out = options.streams?.out ?? ((line: string) => console.log(line))
  const err = options.streams?.err ?? ((line: string) => console.error(line))

  const [command, ...rest] = argv
  if (command === undefined || command === "--help" || command === "-h") {
    out(USAGE)
    return command === undefined ? 2 : 0
  }

  const { positional, flags } = parseArgs(rest)
  const dir = positional[0]
  const json = flags.json === true
  const full = flags.full === true

  if (dir === undefined) {
    err(`transcription ${command}: a composition directory is required`)
    return 2
  }

  if (command !== "read" && command !== "segments" && command !== "advise") {
    err(`transcription: unknown command '${command}'`)
    err(USAGE)
    return 2
  }

  let manifest: Record<string, unknown>
  try {
    manifest = await loadManifest(dir)
  } catch (error) {
    err(`transcription ${command}: ${(error as Error).message}`)
    return 1
  }

  let readings = readCompositionTexts(manifest)

  const index = asNumber(flags.index)
  if (index !== undefined) {
    const picked = readings[index]
    if (picked === undefined) {
      err(`transcription ${command}: no texts[] entry at index ${index} (${readings.length} present)`)
      return 2
    }
    readings = [picked]
  }

  if (readings.length === 0) {
    if (json) out(JSON.stringify({ slug: manifest.slug ?? null, readings: [] }, null, 2))
    else out("This composition carries no texts[] entries yet.")
    return 0
  }

  if (json) {
    out(JSON.stringify({ slug: manifest.slug ?? null, readings }, null, 2))
    return 0
  }

  switch (command) {
    case "read":
      printReadings(out, manifest, readings)
      return 0
    case "segments":
      printSegments(out, readings, full)
      return 0
    case "advise":
      return printAdvisory(out, readings)
  }
}

async function loadManifest(dir: string): Promise<Record<string, unknown>> {
  const path = dir.endsWith(".json") ? dir : join(dir, "composition.json")
  let raw: string
  try {
    raw = await readFile(path, "utf8")
  } catch {
    throw new Error(`No composition manifest at ${path}`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    throw new Error(`Manifest is not valid JSON: ${path} (${(error as Error).message})`)
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Manifest is not a JSON object: ${path}`)
  }
  return parsed as Record<string, unknown>
}

function printReadings(
  out: (line: string) => void,
  manifest: Record<string, unknown>,
  readings: TranscriptionReading[],
): void {
  out(`${String(manifest.slug ?? "(no slug)")}  —  ${readings.length} transcription${readings.length === 1 ? "" : "s"}`)
  out("")

  readings.forEach((reading, position) => {
    const label = reading.label && reading.label.length > 0 ? reading.label : "(no label)"
    out(`[${position}] ${label}`)
    out(`     file      ${reading.filename ?? "(none)"}  lang=${reading.lang ?? "?"}  from=${reading.source ?? "(no take)"}`)
    out(`     form      ${reading.format.format} (${reading.format.confidence.toFixed(2)}) · ${reading.format.language} · ${reading.stats.wordCount} words`)
    out(`     intent    genre=${reading.intent.genre}${reading.intent.multi ? " multi" : ""}${
      reading.intent.relatesTo.length > 0 ? ` rel=${reading.intent.relatesTo.join(",")}` : ""
    }${reading.intent.participants.length > 0 ? ` who=${reading.intent.participants.join(",")}` : ""}${
      reading.intent.to ? ` to=${reading.intent.to}` : ""
    }${reading.intent.from ? ` from=${reading.intent.from}` : ""}`)
    out(`     segments  ${reading.stats.segmentCount} · ${formatMoves(reading.stats.moves)}`)
    out(`     route     ${reading.route.approach} → --strategy ${reading.route.suggestedStrategy}`)
    out(`               ${reading.route.reason}`)
    if (reading.corrections.length > 0) {
      const origin = reading.correctionsFromEntry ? "carried" : "advisory"
      out(`     ${origin}  ${reading.corrections.map((c) => `"${c.term}" → "${c.suggestion}"`).join(" · ")}`)
    }
    out("")
  })
}

function printSegments(
  out: (line: string) => void,
  readings: TranscriptionReading[],
  full: boolean,
): void {
  readings.forEach((reading, position) => {
    const label = reading.label && reading.label.length > 0 ? reading.label : "(no label)"
    out(`[${position}] ${label} — ${reading.segments.length} segments (${reading.format.format})`)
    for (const segment of reading.segments) {
      out(`  ${String(segment.index).padStart(3)}. ${segment.move.padEnd(8)} ${segment.wordCount.toString().padStart(4)}w  [${segment.charStart}-${segment.charEnd}]${
        segment.markers.length > 0 ? `  ⟨${segment.markers.join(" ")}⟩` : ""
      }`)
      out(full ? `       ${segment.text.trim()}` : `       ${segment.gist}`)
    }
    out("")
  })
}

function printAdvisory(out: (line: string) => void, readings: TranscriptionReading[]): number {
  let total = 0
  for (const reading of readings) {
    if (reading.corrections.length === 0) continue
    total += reading.corrections.length
    out(`${reading.filename ?? reading.label ?? "(entry)"}:`)
    for (const correction of reading.corrections) {
      out(`  "${correction.term}" → "${correction.suggestion}"  (${correction.confidence.toFixed(2)}${
        correction.at !== undefined ? `, at ${correction.at}` : ""
      })`)
      if (correction.note) out(`      ${correction.note}`)
    }
  }

  if (total === 0) {
    out("Nothing flagged. (Absence means nothing was noticed — not that the text is clean.)")
  } else {
    out("")
    out(`${total} advisory note${total === 1 ? "" : "s"}. These warn; they are never applied.`)
  }
  return 0
}

function formatMoves(moves: Record<string, number>): string {
  const entries = Object.entries(moves).sort((a, b) => b[1] - a[1])
  if (entries.length === 0) return "no moves"
  return entries.map(([move, count]) => `${move}:${count}`).join(" ")
}

type FlagValue = string | boolean

function parseArgs(argv: string[]): { positional: string[]; flags: Record<string, FlagValue> } {
  const positional: string[] = []
  const flags: Record<string, FlagValue> = {}

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!
    if (!token.startsWith("--")) {
      positional.push(token)
      continue
    }
    const name = token.slice(2)
    const next = argv[index + 1]
    if (next === undefined || next.startsWith("--")) {
      flags[name] = true
    } else {
      flags[name] = next
      index += 1
    }
  }

  return { positional, flags }
}

function asNumber(value: FlagValue | undefined): number | undefined {
  if (typeof value !== "string") return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isSafeInteger(parsed) ? parsed : undefined
}

/** Re-exported so the CLI module is self-sufficient for callers that want the advisory alone. */
export { adviseCorrections }
