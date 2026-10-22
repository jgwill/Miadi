// An episode's plot threads (`<episode>/threads.yaml`), read for the thread
// viewer (`/chronicle/<episode>/threads/<code>`): each thread as its record
// keeps it, its beats with when and by whom they were recorded, the groupings
// proposed from its beats, and the belts the Wampum bridge made from the record
// (Episode 57). Read only; nothing here writes a thread. Ref: jgwill/Miadi#780.
import fs from "node:fs"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { listEpisodes, resolveEpisodeDir } from "@miadi/episode-vessel"
import type { BeltData } from "@miadi/wampum-ui"
import { chronicleRoot } from "./getManifest"
import { crossingBeltsOf } from "./belts"

export interface ThreadBeat {
  at: string | null
  by: string | null
  what: string
  ref: string
  /** Where the ref opens, when it names a commit in a repository or a take. */
  href: string | null
}

export interface PlotThread {
  code: string
  name: string
  state: string | null
  stateNote: string | null
  wantedResult: string | null
  currentReality: string | null
  openedAt: string | null
  openedByBeat: string | null
  committedByBeat: string | null
  carriedBy: string | null
  dependsOn: string[]
  beats: ThreadBeat[]
}

export interface ThreadRecord {
  folder: string
  /** `miadi-chronicle:<N>` (or the folder when the number is shared). */
  address: string
  keeper: string | null
  threads: PlotThread[]
}

export interface ThreadGrouping {
  file: string
  for: string | null
  proposedBy: string
  name: string
  why: string
  beats: number
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null)

function readYaml(file: string): Rec | null {
  try {
    if (fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).size > 2_000_000) return null
    const value = load(fs.readFileSync(file, "utf8"), { schema: JSON_SCHEMA })
    return isRec(value) ? value : null
  } catch {
    return null
  }
}

function episodeDir(folder: string): string | null {
  try {
    return resolveEpisodeDir(folder, { root: chronicleRoot() }).dir
  } catch {
    return null
  }
}

/** `owner/repo@sha` opens the commit on GitHub; `take <id>` opens the take through the door. */
function hrefOf(ref: string, address: string): string | null {
  const commit = /^([\w.-]+)\/([\w.-]+)@([0-9a-f]{7,40})$/i.exec(ref)
  if (commit) return `https://github.com/${commit[1]}/${commit[2]}/commit/${commit[3]}`
  const take = /^take\s+(\d{6,})$/i.exec(ref)
  if (take) return `/api/chronicle/open?uri=${encodeURIComponent(`${address}/captures/${take[1]}`)}`
  return null
}

export function readThreads(folder: string): ThreadRecord | null {
  const dir = episodeDir(folder)
  if (!dir) return null
  const record = readYaml(path.join(dir, "threads.yaml"))
  if (!record || !Array.isArray(record.threads)) return null
  const all = listEpisodes({ root: chronicleRoot() })
  const me = all.find((e) => e.episodePath === folder)
  const unique = me ? all.filter((e) => e.number === me.number).length === 1 : false
  const address = `miadi-chronicle:${me && unique ? me.number : folder}`
  const threads: PlotThread[] = []
  for (const raw of record.threads.filter(isRec)) {
    const code = str(raw.code)
    if (!code) continue
    threads.push({
      code,
      name: str(raw.thread) ?? code,
      state: str(raw.state),
      stateNote: str(raw.state_note),
      wantedResult: str(raw.wanted_result),
      currentReality: str(raw.current_reality),
      openedAt: str(raw.opened_at),
      openedByBeat: str(raw.opened_by_beat),
      committedByBeat: str(raw.committed_by_beat),
      carriedBy: str(raw.carried_by),
      dependsOn: Array.isArray(raw.depends_on) ? raw.depends_on.map(str).filter((x): x is string => !!x) : str(raw.depends_on) ? [str(raw.depends_on)!] : [],
      beats: (Array.isArray(raw.beats) ? raw.beats.filter(isRec) : []).map((b) => {
        const ref = str(b.ref) ?? ""
        return { at: str(b.at), by: str(b.by), what: str(b.what) ?? "", ref, href: ref ? hrefOf(ref, address) : null }
      }),
    })
  }
  return { folder, address, keeper: str(record.keeper), threads }
}

/** The groupings proposed in this episode (`proposals/*.yaml`) that hold beats of one thread. */
export function groupingsOf(folder: string, code: string): ThreadGrouping[] {
  const dir = episodeDir(folder)
  if (!dir) return []
  const out: ThreadGrouping[] = []
  let names: string[] = []
  try {
    names = fs.readdirSync(path.join(dir, "proposals")).filter((n) => /\.ya?ml$/.test(n) && !n.startsWith(".")).sort()
  } catch {
    return []
  }
  for (const name of names) {
    const record = readYaml(path.join(dir, "proposals", name))
    if (!record || !Array.isArray(record.groups)) continue
    for (const group of record.groups.filter(isRec)) {
      const beats = Array.isArray(group.beats) ? group.beats.filter(isRec) : []
      if (!beats.some((b) => str(b.thread) === code)) continue
      out.push({
        file: name,
        for: str(record.for),
        proposedBy: str(record.proposed_by) ?? "an agent",
        name: str(group.name) ?? str(group.id) ?? name,
        why: str(group.why) ?? "",
        beats: beats.filter((b) => str(b.thread) === code).length,
      })
    }
  }
  return out
}

/** The belts the bridge made from this episode's thread record, with the folder of the episode holding each crossing. */
export function threadBelts(threadAddress: string): { folder: string; belt: BeltData }[] {
  const root = chronicleRoot()
  const out: { folder: string; belt: BeltData }[] = []
  for (const episode of listEpisodes({ root })) {
    const dir = episodeDir(episode.episodePath)
    if (!dir || !fs.existsSync(path.join(dir, "crossings"))) continue
    for (const belt of crossingBeltsOf(episode.episodePath)) {
      if (belt.caption?.includes(`, read from ${threadAddress}'s threads`)) out.push({ folder: episode.episodePath, belt })
    }
  }
  return out
}
