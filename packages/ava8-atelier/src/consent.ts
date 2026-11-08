/**
 * The consent ledger — one reader, because there were three and two were wrong.
 *
 * The ledger is an append-only JSONL of acts: what was fetched off a person's
 * device, what was measured out of it, what was destroyed afterwards, and every
 * HELD GATE — a thing named and deliberately not done for want of their word.
 * A gate lives in a ledger, never in scrollback, because scrollback scrolls.
 *
 * ## Why this is a package and not a convenience
 *
 * Three readers of one file, each with its own field convention, shipped in a
 * working plugin. Two of them were silently wrong, and both failures reported
 * safety:
 *
 *   · The upload guard looked for a key named `file`. No writer has ever
 *     produced one — one writes `path`, another `source` / `filename` /
 *     `portal_filename`. The denial that protects a person's recorded voice
 *     could never fire, and nothing said so.
 *
 *   · The session hook matched a release on `event === "released"`. A release
 *     is written as `{event: "held", status: "released"}` — a new entry, never
 *     an edit, so the file stays append-only. Every released gate came back at
 *     the next session start.
 *
 * The fix was not to teach three readers one convention. It was to delete two
 * of them. This module is the survivor.
 *
 * ## Two rules the shapes here exist to keep
 *
 * CONSENT IS NOT TRANSITIVE. A yes for one file is not a yes for the next, so
 * `cleared` names a single file and never a category.
 *
 * A PARTIAL READ IS NOT AN ANSWER. One truncated line — the ordinary result of
 * a crash mid-append — used to make a gate vanish while the summary claimed
 * none were open. Every reader here reports `complete`, and a caller making a
 * safety claim must branch on it.
 */

export interface LedgerEntry {
  readonly ts?: string
  readonly event?: string
  readonly name?: string
  readonly status?: string
  readonly why?: string
  readonly quote?: string
  readonly [key: string]: unknown
}

export interface LedgerRead {
  readonly entries: readonly LedgerEntry[]
  /** `false` when any line could not be parsed. A caller claiming safety must check. */
  readonly complete: boolean
  /** How many lines were unreadable. */
  readonly skipped: number
}

export interface HeldGate extends LedgerEntry {
  readonly name: string
}

/** Every key under which some writer has recorded a filename. One list. */
export const FILE_KEYS = [
  "path", "dest", "source", "filename", "portal_filename", "out", "src",
] as const

/** Keys that mark an entry as concerning a person's recorded voice. */
export const VOICE_KEYS = ["voice", "contains_voice", "his_voice"] as const

function isUrl(value: string): boolean {
  return value.includes("://")
}

function basename(value: string): string {
  const trimmed = value.replace(/\/+$/, "")
  const cut = trimmed.lastIndexOf("/")
  return cut >= 0 ? trimmed.slice(cut + 1) : trimmed
}

/**
 * Every FILENAME an entry refers to, under any key a writer has used.
 *
 * A URL is not a filename. Taking the basename of one once put `download` and
 * `audio` into the voiced set, after which every upload mentioning those words
 * was refused — and a guard that fires on ordinary work gets switched off.
 */
export function entryBasenames(entry: LedgerEntry): Set<string> {
  const names = new Set<string>()
  for (const key of FILE_KEYS) {
    const value = entry[key]
    if (typeof value !== "string" || !value || isUrl(value)) continue
    const base = basename(value)
    if (base && base !== "." && base !== "..") names.add(base)
  }
  return names
}

function marksVoice(entry: LedgerEntry): boolean {
  return VOICE_KEYS.some((key) => Boolean(entry[key]))
}

/**
 * Parse ledger text. Unreadable lines are counted, never guessed at.
 *
 * Takes text rather than a path on purpose: this package touches no
 * filesystem, so it runs in a browser, in a test, and on the capture device
 * itself. Whoever holds the file passes its contents.
 */
export function readLedger(text: string): LedgerRead {
  const entries: LedgerEntry[] = []
  let skipped = 0
  for (const raw of String(text ?? "").split("\n")) {
    const line = raw.trim()
    if (!line) continue
    try {
      const parsed = JSON.parse(line)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        entries.push(parsed as LedgerEntry)
      } else {
        skipped += 1
      }
    } catch {
      skipped += 1
    }
  }
  return { entries, complete: skipped === 0, skipped }
}

/**
 * Filenames marked as carrying a person's voice and not since cleared.
 *
 * Returns `null` when the ledger could not be read whole — "nothing is marked"
 * and "I could not look" must never share an idiom, because a check that
 * cannot tell them apart always returns the one that lets you keep moving.
 *
 * A mark is lifted by a `cleared` entry naming the file. Without that, a
 * refusal had no door, and a refusal with no door is how a guard gets disabled.
 */
export function voicedBasenames(read: LedgerRead): Set<string> | null {
  if (!read.complete) return null
  const marked = new Set<string>()
  const cleared = new Set<string>()
  for (const entry of read.entries) {
    if (entry.event === "cleared") {
      for (const name of entryBasenames(entry)) cleared.add(name)
    } else if (marksVoice(entry)) {
      for (const name of entryBasenames(entry)) marked.add(name)
    }
  }
  for (const name of cleared) marked.delete(name)
  return marked
}

/**
 * The gates still waiting on a person's word, newest first.
 *
 * Returns `null` on a partial read, for the same reason as above.
 *
 * The comparison is TEMPORAL. Collecting released names with no regard to time
 * made one release disarm that name forever: a later hold went unseen, and a
 * release for a name never held pre-emptively disarmed every future hold of it.
 * That is exactly the transitivity this module refuses. Distinct holds of one
 * name are all returned — two reasons are two gates, and collapsing them drops
 * one silently.
 */
export function openGates(read: LedgerRead): HeldGate[] | null {
  if (!read.complete) return null
  const held = read.entries.filter((e) => e.event === "held" && typeof e.name === "string")
  const latestRelease = new Map<string, string>()
  for (const entry of held) {
    if (entry.status !== "released") continue
    const name = entry.name as string
    const ts = entry.ts ?? ""
    if (ts >= (latestRelease.get(name) ?? "")) latestRelease.set(name, ts)
  }
  return held
    .filter(
      (e) =>
        e.status !== "released" &&
        (e.ts ?? "") > (latestRelease.get(e.name as string) ?? ""),
    )
    .sort((a, b) => (b.ts ?? "").localeCompare(a.ts ?? "")) as HeldGate[]
}
