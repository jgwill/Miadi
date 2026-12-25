/** The uncommitted files as a person reads them: by who holds them, then by episode, the oldest first (jgwill/Miadi#1229). */
import type { UncommittedFile, UncommittedReport } from "@miadi/inquiry-weave"

export type UncommittedAnswer = Omit<UncommittedReport, "gitRoot">

export interface UncommittedGroup {
  key: string
  /** The episode's number, or null for files outside any episode. */
  number: number | null
  /** The folder the files share, from the checkout's root. */
  folder: string
  oldest?: string
  files: (UncommittedFile & { name: string })[]
}

/** Files of one episode together. The others by the two first folders of their path, so forty outputs are one row. */
export function groupFiles(files: UncommittedFile[]): UncommittedGroup[] {
  const groups = new Map<string, UncommittedGroup>()
  for (const file of files) {
    const parts = file.path.split("/")
    const at = file.episode ? parts.indexOf(file.episode) + 1 : Math.min(2, parts.length - 1)
    const folder = parts.slice(0, at).join("/")
    const group = groups.get(folder) ?? { key: folder || ".", number: file.number ?? null, folder, files: [] }
    group.files.push({ ...file, name: parts.slice(at).join("/") })
    if (file.since && (!group.oldest || file.since < group.oldest)) group.oldest = file.since
    groups.set(folder, group)
  }
  return [...groups.values()].sort((a, b) => (a.oldest ?? "").localeCompare(b.oldest ?? ""))
}

/** What a door wrote and could not land yet, apart from what no door claims. */
export function splitClaimed(files: UncommittedFile[]): { owed: UncommittedFile[]; unclaimed: UncommittedFile[] } {
  return { owed: files.filter((file) => file.door), unclaimed: files.filter((file) => !file.door) }
}

/** Landings whose files are committed and not pushed, as files, so they are read in the same rows. */
export function pushFiles(toPush: UncommittedReport["toPush"]): UncommittedFile[] {
  return toPush.flatMap(({ paths, at, door, by, observed }) => paths.map((path) => {
    const episode = path.split("/").find((part) => /-episode-\d+/.test(part))
    const number = Number(/-episode-0*(\d+)/.exec(episode ?? "")?.[1])
    return { path, ...(episode ? { episode, number } : {}), state: "changed" as const, staged: false, since: at, door, ...(by ? { by } : {}), owed: { id: at, at, tries: 1, observed } }
  }))
}

/** An episode's folder in words, without its date and number. */
export const slugWords = (folder: string) => (/-episode-\d+-(.+)$/.exec(folder)?.[1] ?? "").replaceAll("-", " ")

/** What git said, in words that name what a person can do. Anything else is given as it was said. */
export function reasonWords(observed: string): string {
  const [, marker] = /^(MERGE_HEAD|CHERRY_PICK_HEAD|rebase-merge|rebase-apply) is present/.exec(observed) ?? []
  if (!marker) return observed
  const what = marker === "MERGE_HEAD" ? "A merge" : marker === "CHERRY_PICK_HEAD" ? "A cherry-pick" : "A rebase"
  return `${what} is unfinished in the checkout. Whoever started it has to finish it first.`
}

/** How long ago, in the largest unit that says something. */
export function agoWords(since: string | undefined, now: number): string {
  if (!since) return ""
  const minutes = Math.max(0, Math.round((now - Date.parse(since)) / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} h`
  return `${Math.round(hours / 24)} days`
}
