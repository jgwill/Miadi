import { randomUUID } from "crypto"
import { mkdir, readFile, rename, writeFile } from "fs/promises"
import { dirname, join } from "path"

export type AssemblySignalKind =
  | "status"
  | "handoff"
  | "decision"
  | "risk"
  | "request"
  | "note"

export interface AssemblySignalPersona {
  id: string
  name: string
  symbol: string
  role: string
  voiceHint: string
}

export interface AssemblySignalAcceptanceTarget {
  id: string
  name: string
  status: "unacceptable" | "staging" | "acceptable"
  currentReality: string
  nextAcceptableStep: string
  assemblySignalRole: string
}

export interface AssemblySignal {
  id: string
  timestamp: string
  persona: string
  kind: AssemblySignalKind
  text: string
  source?: string
  workingDirectory?: string
  handled: boolean
  handledAt?: string
}

export interface AssemblySignalManifest {
  schemaVersion: 1
  updatedAt: string
  signals: AssemblySignal[]
}

export interface PublishAssemblySignalInput {
  text: string
  persona?: string
  kind?: AssemblySignalKind
  source?: string
  workingDirectory?: string
}

export const ASSEMBLY_SIGNAL_KINDS: AssemblySignalKind[] = [
  "status",
  "handoff",
  "decision",
  "risk",
  "request",
  "note",
]

export const ASSEMBLY_SIGNAL_PERSONAS: AssemblySignalPersona[] = [
  {
    id: "mia",
    name: "Mia",
    symbol: "M",
    role: "Recursive DevOps Architect",
    voiceHint: "precise, structural, accountable",
  },
  {
    id: "miette",
    name: "Miette",
    symbol: "M",
    role: "Narrative Illuminator",
    voiceHint: "warm, connective, story-aware",
  },
  {
    id: "ava",
    name: "Ava",
    symbol: "A",
    role: "Ceremonial Keeper",
    voiceHint: "relational, grounded, protocol-aware",
  },
  {
    id: "operator",
    name: "Operator",
    symbol: "O",
    role: "Human steward",
    voiceHint: "direct, contextual, practical",
  },
]

export const ASSEMBLY_SIGNAL_ACCEPTANCE_TARGETS: AssemblySignalAcceptanceTarget[] = [
  {
    id: "a2a",
    name: "A2A messaging",
    status: "unacceptable",
    currentReality:
      "Redis queue and HTTP routes exist, but the demo still simulates execution and traceId is not persisted on stored messages.",
    nextAcceptableStep:
      "Persist traceId/reply metadata and prove one real runtime adapter can consume a task and return a result.",
    assemblySignalRole:
      "Use signals as the human-visible handoff ledger until A2A has real execution semantics.",
  },
  {
    id: "live-story-monitor",
    name: "Live story monitoring",
    status: "unacceptable",
    currentReality:
      "The stream and UI exist, but event selection is sampling-oriented and not a deterministic operator witness.",
    nextAcceptableStep:
      "Feed deterministic Assembly Signal events into the stream before adding richer narrative remixing.",
    assemblySignalRole:
      "Signals provide a small source-of-record that the monitor can safely render first.",
  },
  {
    id: "narrative-performance",
    name: "Narrative performance",
    status: "unacceptable",
    currentReality:
      "Audio/performance paths are present but unproven as a reliable review surface for operational work.",
    nextAcceptableStep:
      "Start with browser speech over handled/unhandled signal text, then graduate to generated audio after a stable proof.",
    assemblySignalRole:
      "Signals define the backlog that should be spoken before investing in heavier audio generation.",
  },
  {
    id: "github-event-storytelling",
    name: "GitHub event storytelling",
    status: "unacceptable",
    currentReality:
      "GitHub ETL is useful, while story generation remains below acceptable quality for trusted operator context.",
    nextAcceptableStep:
      "Convert selected GitHub events into terse signals first; only generate stories after those summaries are accurate.",
    assemblySignalRole:
      "Signals become the acceptance gate between raw GitHub events and narrative layers.",
  },
]

const DEFAULT_MANIFEST: AssemblySignalManifest = {
  schemaVersion: 1,
  updatedAt: new Date(0).toISOString(),
  signals: [],
}

export function getAssemblySignalManifestPath() {
  return (
    process.env.ASSEMBLY_SIGNAL_MANIFEST ||
    join(process.cwd(), ".miadi", "assembly-signal", "manifest.json")
  )
}

export async function readAssemblySignalManifest(): Promise<AssemblySignalManifest> {
  const manifestPath = getAssemblySignalManifestPath()

  try {
    const raw = await readFile(manifestPath, "utf8")
    const parsed = JSON.parse(raw) as Partial<AssemblySignalManifest>
    const signals = Array.isArray(parsed.signals)
      ? parsed.signals.filter(isAssemblySignal)
      : []

    return {
      schemaVersion: 1,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : DEFAULT_MANIFEST.updatedAt,
      signals,
    }
  } catch (error) {
    if (isMissingFile(error)) {
      return { ...DEFAULT_MANIFEST, signals: [] }
    }

    throw error
  }
}

export async function publishAssemblySignal(
  input: PublishAssemblySignalInput
): Promise<{ signal: AssemblySignal; manifest: AssemblySignalManifest }> {
  const text = input.text.trim()

  if (!text) {
    throw new Error("Signal text is required")
  }

  const now = new Date().toISOString()
  const signal: AssemblySignal = {
    id: `sig-${randomUUID()}`,
    timestamp: now,
    persona: normalizePersona(input.persona),
    kind: normalizeKind(input.kind),
    text,
    source: normalizeOptional(input.source),
    workingDirectory: normalizeOptional(input.workingDirectory),
    handled: false,
  }

  const manifest = await readAssemblySignalManifest()
  const nextManifest: AssemblySignalManifest = {
    schemaVersion: 1,
    updatedAt: now,
    signals: [...manifest.signals, signal],
  }

  await writeAssemblySignalManifest(nextManifest)
  return { signal, manifest: nextManifest }
}

export async function markAssemblySignalHandled(id: string) {
  const manifest = await readAssemblySignalManifest()
  const now = new Date().toISOString()
  let changed = false

  const signals = manifest.signals.map((signal) => {
    if (signal.id !== id || signal.handled) {
      return signal
    }

    changed = true
    return { ...signal, handled: true, handledAt: now }
  })

  if (!changed) {
    return { changed, manifest }
  }

  const nextManifest = { ...manifest, updatedAt: now, signals }
  await writeAssemblySignalManifest(nextManifest)
  return { changed, manifest: nextManifest }
}

export async function markAllAssemblySignalsHandled() {
  const manifest = await readAssemblySignalManifest()
  const now = new Date().toISOString()
  let changed = false

  const signals = manifest.signals.map((signal) => {
    if (signal.handled) {
      return signal
    }

    changed = true
    return { ...signal, handled: true, handledAt: now }
  })

  if (!changed) {
    return { changed, manifest }
  }

  const nextManifest = { ...manifest, updatedAt: now, signals }
  await writeAssemblySignalManifest(nextManifest)
  return { changed, manifest: nextManifest }
}

async function writeAssemblySignalManifest(manifest: AssemblySignalManifest) {
  const manifestPath = getAssemblySignalManifestPath()
  const tmpPath = `${manifestPath}.${process.pid}.${Date.now()}.tmp`
  const serialized = `${JSON.stringify(manifest, null, 2)}\n`

  await mkdir(dirname(manifestPath), { recursive: true })
  await writeFile(tmpPath, serialized, "utf8")
  await rename(tmpPath, manifestPath)
}

function normalizePersona(persona?: string) {
  const candidate = persona?.trim().toLowerCase()
  return candidate || "mia"
}

function normalizeKind(kind?: AssemblySignalKind) {
  return kind && ASSEMBLY_SIGNAL_KINDS.includes(kind) ? kind : "note"
}

function normalizeOptional(value?: string) {
  const normalized = value?.trim()
  return normalized || undefined
}

function isAssemblySignal(value: unknown): value is AssemblySignal {
  if (!value || typeof value !== "object") {
    return false
  }

  const signal = value as Partial<AssemblySignal>
  return (
    typeof signal.id === "string" &&
    typeof signal.timestamp === "string" &&
    typeof signal.persona === "string" &&
    typeof signal.text === "string" &&
    typeof signal.handled === "boolean" &&
    ASSEMBLY_SIGNAL_KINDS.includes(signal.kind as AssemblySignalKind)
  )
}

function isMissingFile(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ENOENT"
  )
}
