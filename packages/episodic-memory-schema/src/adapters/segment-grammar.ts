/**
 * The episode "writing pattern" grammar — filesystem-free.
 *
 * This is the shared, dependency-free classifier for an episode folder's file
 * names: which files are the mains (`script.md`, `narration.txt`,
 * `revision-notes.md`), which belong to a segment (`chapter-NN` / `interlude-NN`
 * / `part-NN`) and in what role (`-script` / `-narration` / `-revision-notes` /
 * `-transcript`), and which are per-segment or full-episode audio.
 *
 * It was lifted verbatim from the app's `episodeRoom.ts` so forgewright and the
 * book tooling read an episode's structure the same way the `/chronicle` surface
 * does, without forking the grammar. It operates on a directory snapshot (a list
 * of file names) and returns which file plays which role — it never reads file
 * contents or touches the filesystem. The app remains free to read the mapped
 * files for their text/audio; this module only names the structure.
 */

const TEXT_EXT = new Set([".md", ".txt"])
const AUDIO_EXT = new Set([".mp3", ".ogg"])

export type SegmentKind = "chapter" | "interlude" | "part"

export type EpisodeFileRole =
  | "script"
  | "narration"
  | "revision"
  | "transcript"
  | "doc"
  | "audio"

export interface ClassifiedEpisodeFile {
  role: EpisodeFileRole
  /** The stem after the role suffix is stripped (`""` for the mains). */
  stem: string
  file: string
  ext: string
}

export interface SegmentAudioDescriptor {
  file: string
  label: string
  /** The segment stem this audio attaches to (`"episode"` for the full episode). */
  sub: string
  primary: boolean
}

export interface SegmentDescriptor {
  /** The segment stem, e.g. `chapter-01` — the true key. */
  id: string
  kind: SegmentKind
  order: number
  label: string
  /** Role → file name for this segment (script/narration/revision/transcript). */
  roles: Partial<Record<EpisodeFileRole, string>>
  /** True when the segment's narration file is markdown (`.md`, not `.txt`). */
  narrationIsMarkdown: boolean
  /** Audio files whose stem is this segment's stem. */
  audio: SegmentAudioDescriptor[]
}

export interface MainDocuments {
  /** File name of the main script (`script.md` / `-script.md`). */
  script?: string
  /** File name of the main narration (`narration.txt|md`). */
  narration?: string
  narrationIsMarkdown: boolean
  /** File name of the main revision notes (`revision-notes.md`). */
  revision?: string
}

export interface DocDescriptor {
  file: string
  label: string
}

export interface EpisodeSegmentModel {
  mains: MainDocuments
  segments: SegmentDescriptor[]
  audio: SegmentAudioDescriptor[]
  docs: DocDescriptor[]
}

const DOC_LABELS: Record<string, string> = {
  readme: "README",
  "source-ledger": "Source Ledger",
  agents: "AGENTS",
  "relational-map": "Relational Map",
  "medicine-wheel-snapshot": "Medicine Wheel Snapshot",
  "audio-manifest": "Audio Manifest",
  "delivery-notes": "Delivery Notes",
  synopsis: "Synopsis",
  "context-setting": "Context Setting",
  status: "Status",
}

function extname(file: string): string {
  const dot = file.lastIndexOf(".")
  return dot <= 0 ? "" : file.slice(dot).toLowerCase()
}

function titleize(value: string): string {
  return value
    .replace(/[-_]+/g, " ")
    .trim()
    .split(" ")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ")
}

/** Classify one file name into its role + stem, or null when it is ignorable. */
export function classifyEpisodeFile(file: string): ClassifiedEpisodeFile | null {
  const ext = extname(file)
  const base = file.slice(0, file.length - ext.length)
  if (AUDIO_EXT.has(ext)) return { role: "audio", stem: base, file, ext }
  if (!TEXT_EXT.has(ext)) return null
  if (base.endsWith("-script")) return { role: "script", stem: base.slice(0, -"-script".length), file, ext }
  if (base.endsWith("-narration")) return { role: "narration", stem: base.slice(0, -"-narration".length), file, ext }
  if (base.endsWith("-revision-notes")) return { role: "revision", stem: base.slice(0, -"-revision-notes".length), file, ext }
  if (base.endsWith("-transcript")) return { role: "transcript", stem: base.slice(0, -"-transcript".length), file, ext }
  return { role: "doc", stem: base, file, ext }
}

/** Parse a segment stem (`chapter-01`, `interlude-2`, `part-03-title`). */
export function segmentKeyFromStem(
  stem: string,
): { kind: SegmentKind; order: number; label: string } | null {
  let match = stem.match(/^chapter-0*(\d+)/)
  if (match) return { kind: "chapter", order: Number(match[1]), label: `Chapter ${Number(match[1])}` }
  match = stem.match(/^interlude-0*(\d+)/)
  if (match) return { kind: "interlude", order: Number(match[1]), label: `Interlude ${Number(match[1])}` }
  match = stem.match(/part-0*(\d+)[-_]?(.*)$/)
  if (match) {
    const tail = match[2] ? ` · ${titleize(match[2])}` : ""
    return { kind: "part", order: Number(match[1]), label: `Part ${Number(match[1])}${tail}` }
  }
  return null
}

function audioLabel(stem: string): { label: string; sub: string; primary: boolean } {
  if (stem === "episode") return { label: "Full episode", sub: "episode", primary: true }
  const segment = segmentKeyFromStem(stem)
  if (segment) return { label: segment.label, sub: stem, primary: false }
  return { label: titleize(stem), sub: stem, primary: false }
}

function toFileName(entry: string | { relativePath: string }): string | null {
  const raw = typeof entry === "string" ? entry : entry?.relativePath
  if (typeof raw !== "string" || raw.length === 0) return null
  // A segment grammar is a flat, single-directory grammar: nested paths are not
  // episode segments. Take the basename so callers may pass either shape.
  const slash = Math.max(raw.lastIndexOf("/"), raw.lastIndexOf("\\"))
  const name = slash === -1 ? raw : raw.slice(slash + 1)
  return name.length > 0 ? name : null
}

/**
 * Observe an episode folder's file names into its structural model: mains,
 * ordered segments (with per-segment roles + audio), full-episode/loose audio,
 * and loose docs. Deterministic and content-free — pass the directory's file
 * names (or entries with a `relativePath`); nested paths are keyed by basename.
 */
export function observeEpisodeSegments(
  files: ReadonlyArray<string | { relativePath: string }>,
): EpisodeSegmentModel {
  const mains: MainDocuments = { narrationIsMarkdown: false }
  const audio: SegmentAudioDescriptor[] = []
  const docs: DocDescriptor[] = []
  const segmentMap = new Map<
    string,
    { key: { kind: SegmentKind; order: number; label: string }; roles: Partial<Record<EpisodeFileRole, ClassifiedEpisodeFile>> }
  >()

  for (const entry of files) {
    const file = toFileName(entry)
    if (file === null) continue
    const classified = classifyEpisodeFile(file)
    if (!classified) continue

    if (classified.role === "script" && classified.stem === "") {
      mains.script = file
      continue
    }
    if (classified.role === "audio") {
      const meta = audioLabel(classified.stem)
      audio.push({ file, label: meta.label, sub: meta.sub, primary: meta.primary })
    }
    if (classified.role === "doc") {
      const key = classified.stem.toLowerCase()
      if (classified.stem === "script") {
        mains.script = file
      } else if (classified.stem === "narration") {
        mains.narration = file
        mains.narrationIsMarkdown = classified.ext === ".md"
      } else if (classified.stem === "revision-notes") {
        mains.revision = file
      } else {
        docs.push({ file, label: DOC_LABELS[key] ?? titleize(classified.stem) })
      }
      continue
    }
    if (classified.role === "narration" && classified.stem === "") {
      mains.narration = file
      mains.narrationIsMarkdown = classified.ext === ".md"
      continue
    }
    if (classified.role === "revision" && classified.stem === "") {
      mains.revision = file
      continue
    }
    if (classified.role === "transcript" && classified.stem === "") continue

    const key = segmentKeyFromStem(classified.stem)
    if (!key) continue
    const bucket = segmentMap.get(classified.stem) ?? { key, roles: {} }
    bucket.roles[classified.role] = classified
    segmentMap.set(classified.stem, bucket)
  }

  const segments: SegmentDescriptor[] = []
  for (const [stem, bucket] of segmentMap) {
    const narration = bucket.roles.narration
    const segment: SegmentDescriptor = {
      id: stem,
      kind: bucket.key.kind,
      order: bucket.key.order,
      label: bucket.key.label,
      roles: {},
      narrationIsMarkdown: narration ? narration.ext === ".md" : false,
      audio: audio.filter((track) => track.sub === stem),
    }
    for (const [role, classified] of Object.entries(bucket.roles)) {
      segment.roles[role as EpisodeFileRole] = classified.file
    }
    segments.push(segment)
  }

  segments.sort((left, right) => {
    if (left.order !== right.order) return left.order - right.order
    const rank = (kind: SegmentKind) => (kind === "chapter" ? 0 : kind === "interlude" ? 1 : 2)
    return rank(left.kind) - rank(right.kind)
  })

  audio.sort((left, right) => {
    const primaryRank = (track: SegmentAudioDescriptor) => (track.primary ? 0 : 1)
    return primaryRank(left) - primaryRank(right) || left.sub.localeCompare(right.sub)
  })
  docs.sort((left, right) => left.label.localeCompare(right.label))

  return { mains, segments, audio, docs }
}
