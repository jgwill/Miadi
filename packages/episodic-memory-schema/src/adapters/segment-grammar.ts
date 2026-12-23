/**
 * The episode "writing pattern" grammar — filesystem-free.
 *
 * This is the shared, dependency-free classifier for an episode folder's file
 * names: which files are the mains (`script.md`, `narration.txt`,
 * `revision-notes.md`), which belong to a segment (`chapter-NN` / `interlude-NN`
 * / `part-NN`) and in what role (`-script` / `-narration` / `-revision-notes` /
 * `-transcript`), and which are per-segment or full-episode audio.
 *
 * This is the one copy of the grammar. The `/chronicle` room
 * (`app/chronicle/lib/episodeRoom.ts`), `mkchapter` and every other reader
 * consume it. It operates on a directory snapshot (a list of names) and returns
 * which file plays which role. It never reads file contents or touches the
 * filesystem.
 *
 * What opens a segment (jgwill/Miadi#1347):
 *
 *  - a text file with a role suffix: `chapter-03-<slug>-script.md`;
 *  - a text file with no role suffix whose name starts with `chapter-NN` or
 *    `interlude-NN`: `chapter-09-<slug>.md` is that chapter's text. Agents write
 *    chapters this way, and Episode 587 held four that no reader saw. A bare
 *    `part-NN-…` file stays a document, because every one in the chronicle is
 *    kept beside a part (an issue map, delivery notes);
 *  - a folder whose name starts with `chapter-NN` or `interlude-NN`. It gives
 *    its files to the segment of the same stem.
 *
 * Audio alone opens no segment. A bare text file or a folder whose stem extends
 * a segment's stem is kept beside that segment, as its companion.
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
  /** What the stem says after the number, titleized. Absent when it says nothing more. */
  title?: string
  /** Role → file name for this segment (script/narration/revision/transcript). */
  roles: Partial<Record<EpisodeFileRole, string>>
  /** True when the segment's narration file is markdown (`.md`, not `.txt`). */
  narrationIsMarkdown: boolean
  /** Audio files whose stem is this segment's stem. */
  audio: SegmentAudioDescriptor[]
  /** Text files kept beside the segment: their stem extends its stem. They are in `docs` too. */
  companions: string[]
  /** The folder of the same stem, when the segment keeps files in one. */
  folder?: string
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

export interface SegmentKey {
  kind: SegmentKind
  order: number
  label: string
  /** What the stem says after the number, titleized: `chapter-07-when-a-seat-compacts` → "When A Seat Compacts". */
  title?: string
}

/**
 * Parse a segment stem (`chapter-01`, `interlude-2`, `part-03-title`). An
 * interlude may name the two chapters it stands between (`interlude-07-08-…`);
 * it is ordered after the first.
 */
export function segmentKeyFromStem(stem: string): SegmentKey | null {
  const titled = (tail: string) => {
    const title = titleize(tail)
    return title ? { title } : {}
  }
  let match = stem.match(/^chapter-0*(\d+)(.*)$/)
  if (match) return { kind: "chapter", order: Number(match[1]), label: `Chapter ${Number(match[1])}`, ...titled(match[2]) }
  match = stem.match(/^interlude-0*(\d+)-0*(\d+)(?=-|$)(.*)$/)
  if (match && Number(match[2]) === Number(match[1]) + 1) {
    return { kind: "interlude", order: Number(match[1]), label: `Interlude ${Number(match[1])}–${Number(match[2])}`, ...titled(match[3]) }
  }
  match = stem.match(/^interlude-0*(\d+)(.*)$/)
  if (match) return { kind: "interlude", order: Number(match[1]), label: `Interlude ${Number(match[1])}`, ...titled(match[2]) }
  match = stem.match(/part-0*(\d+)[-_]?(.*)$/)
  if (match) {
    const tail = match[2] ? ` · ${titleize(match[2])}` : ""
    return { kind: "part", order: Number(match[1]), label: `Part ${Number(match[1])}${tail}`, ...titled(match[2] ?? "") }
  }
  return null
}

function audioLabel(stem: string): { label: string; sub: string; primary: boolean } {
  if (stem === "episode") return { label: "Full episode", sub: "episode", primary: true }
  const segment = segmentKeyFromStem(stem)
  if (segment) return { label: segment.label, sub: stem, primary: false }
  return { label: titleize(stem), sub: stem, primary: false }
}

/** The names a bare text file or a folder must carry to open a segment by itself. */
const OPENS_ALONE = /^(?:chapter|interlude)-\d/

/** The longest stem in `stems` that `stem` extends by a further `-word`, or null. */
function extendedStem(stem: string, stems: Iterable<string>): string | null {
  let best: string | null = null
  for (const candidate of stems) {
    if (stem.startsWith(`${candidate}-`) && candidate.length > (best?.length ?? 0)) best = candidate
  }
  return best
}

/** One name in an episode folder. `directory` marks a folder; a plain string is a file. */
export type EpisodeFolderEntry = string | { relativePath: string; directory?: boolean }

function toFileName(entry: EpisodeFolderEntry): string | null {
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
 * and loose docs. Deterministic and content-free — pass the directory's names
 * (or entries with a `relativePath`, and `directory: true` for a folder);
 * nested paths are keyed by basename.
 */
export function observeEpisodeSegments(
  files: ReadonlyArray<EpisodeFolderEntry>,
): EpisodeSegmentModel {
  const mains: MainDocuments = { narrationIsMarkdown: false }
  const audio: SegmentAudioDescriptor[] = []
  const docs: DocDescriptor[] = []
  const segmentMap = new Map<
    string,
    { key: SegmentKey; roles: Partial<Record<EpisodeFileRole, ClassifiedEpisodeFile>>; companions: string[]; folder?: string }
  >()
  const bucketFor = (stem: string, key: SegmentKey) => {
    const bucket = segmentMap.get(stem) ?? { key, roles: {}, companions: [] }
    segmentMap.set(stem, bucket)
    return bucket
  }
  const document = (classified: ClassifiedEpisodeFile) =>
    docs.push({ file: classified.file, label: DOC_LABELS[classified.stem.toLowerCase()] ?? titleize(classified.stem) })
  const bare: ClassifiedEpisodeFile[] = []
  const folders: string[] = []

  for (const entry of files) {
    const file = toFileName(entry)
    if (file === null) continue
    if (typeof entry !== "string" && entry.directory) {
      if (OPENS_ALONE.test(file)) folders.push(file)
      continue
    }
    const classified = classifyEpisodeFile(file)
    if (!classified) continue

    if (classified.role === "script" && classified.stem === "") {
      mains.script = file
      continue
    }
    if (classified.role === "audio") {
      const meta = audioLabel(classified.stem)
      audio.push({ file, label: meta.label, sub: meta.sub, primary: meta.primary })
      // It attaches to its segment by stem below. Alone it opens none: an empty panel would tell nothing.
      continue
    }
    if (classified.role === "doc") {
      if (classified.stem === "script") {
        mains.script = file
      } else if (classified.stem === "narration") {
        mains.narration = file
        mains.narrationIsMarkdown = classified.ext === ".md"
      } else if (classified.stem === "revision-notes") {
        mains.revision = file
      } else {
        bare.push(classified)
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
    bucketFor(classified.stem, key).roles[classified.role] = classified
  }

  // Bare text files, shortest stem first, so a chapter's own text is known
  // before a file that extends its name.
  bare.sort((left, right) => left.stem.length - right.stem.length || (left.file < right.file ? -1 : 1))
  for (const classified of bare) {
    const own = segmentMap.get(classified.stem)
    const beside = own ? null : extendedStem(classified.stem, segmentMap.keys())
    const key = own || beside !== null || !OPENS_ALONE.test(classified.stem) ? null : segmentKeyFromStem(classified.stem)
    if (key) {
      bucketFor(classified.stem, key).roles.script = classified
      continue
    }
    if (own && !own.roles.script) {
      own.roles.script = classified
      continue
    }
    const holder = own ?? (beside === null ? undefined : segmentMap.get(beside))
    holder?.companions.push(classified.file)
    document(classified)
  }

  folders.sort((left, right) => left.length - right.length || (left < right ? -1 : 1))
  for (const folder of folders) {
    const stem = segmentMap.has(folder) ? folder : extendedStem(folder, segmentMap.keys())
    const key = segmentKeyFromStem(folder)
    const holder = stem !== null ? segmentMap.get(stem) : key ? bucketFor(folder, key) : undefined
    if (holder && !holder.folder) holder.folder = folder
  }

  const segments: SegmentDescriptor[] = []
  for (const [stem, bucket] of segmentMap) {
    const narration = bucket.roles.narration
    const segment: SegmentDescriptor = {
      id: stem,
      kind: bucket.key.kind,
      order: bucket.key.order,
      label: bucket.key.label,
      ...(bucket.key.title ? { title: bucket.key.title } : {}),
      roles: {},
      narrationIsMarkdown: narration ? narration.ext === ".md" : false,
      audio: audio.filter((track) => track.sub === stem),
      companions: [...bucket.companions].sort(),
      ...(bucket.folder ? { folder: bucket.folder } : {}),
    }
    for (const [role, classified] of Object.entries(bucket.roles)) {
      segment.roles[role as EpisodeFileRole] = classified.file
    }
    segments.push(segment)
  }

  segments.sort((left, right) => {
    if (left.order !== right.order) return left.order - right.order
    const rank = (kind: SegmentKind) => (kind === "chapter" ? 0 : kind === "interlude" ? 1 : 2)
    // Two chapters may carry the same number; their stems keep them apart and in a stable order.
    return rank(left.kind) - rank(right.kind) || (left.id < right.id ? -1 : 1)
  })

  for (const segment of segments) segment.audio.sort((left, right) => (left.file < right.file ? -1 : 1))
  audio.sort((left, right) => {
    const primaryRank = (track: SegmentAudioDescriptor) => (track.primary ? 0 : 1)
    return primaryRank(left) - primaryRank(right) || left.sub.localeCompare(right.sub) || (left.file < right.file ? -1 : 1)
  })
  docs.sort((left, right) => left.label.localeCompare(right.label) || (left.file < right.file ? -1 : 1))

  return { mains, segments, audio, docs }
}
