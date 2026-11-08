/**
 * The belts an episode holds, for reading in the room, on a ceremony page, and
 * at the Author's Desk (`@miadi/wampum-ui`).
 *
 * A crossing is a folder under an episode's `crossings/` holding `belt.json`
 * (the bridge's belt), `narrative.ncp.json` (the NCP narrative it projected)
 * and `crossing.json` (the bridge's report); a rerun sits in a subfolder of the
 * first (Episode 57, `crossings/ep120-plot-threads/rerun-50d2ff57`). When the
 * narrative was read from a thread record its moments are threads, and each
 * links to its record. A desk's own crossing (`desk/<key>.crossing.json`) is a
 * belt whose moments are the author's acts; it is read only by the desk.
 * Ref: jgwill/Miadi#780.
 */
import fs from "node:fs"
import path from "node:path"
import { listEpisodes, resolveEpisodeDir } from "@miadi/episode-vessel"
import { beltDataFrom, type BeltData, type CrossingNoteView } from "@miadi/wampum-ui"
import { chronicleRoot } from "./getManifest"

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)

function readJson(file: string): Rec | null {
  try {
    const stat = fs.lstatSync(file)
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) return null
    const value = JSON.parse(fs.readFileSync(file, "utf8"))
    return isRec(value) ? value : null
  } catch {
    return null
  }
}

function episodeAddress(folder: string): string {
  const root = chronicleRoot()
  const all = listEpisodes({ root })
  const me = all.find((e) => e.episodePath === folder)
  if (!me) return `miadi-chronicle:${folder}`
  return all.filter((e) => e.number === me.number).length === 1 ? `miadi-chronicle:${me.number}` : `miadi-chronicle:${folder}`
}

/** The episode whose thread record a narrative was read from (`Plot threads read from <folder>/threads.yaml`). */
function threadSource(narrativeDoc: Rec): string | null {
  const story = isRec(narrativeDoc.story) ? narrativeDoc.story : null
  const logline = typeof story?.logline === "string" ? story.logline : ""
  const m = /read from ([A-Za-z0-9._-]+)\/threads\.ya?ml/.exec(logline)
  return m ? m[1]! : null
}

function narrativeOf(doc: Rec): Rec | null {
  const story = isRec(doc.story) ? doc.story : null
  const narratives = Array.isArray(story?.narratives) ? story!.narratives : []
  return isRec(narratives[0]) ? (narratives[0] as Rec) : null
}

function momentsOf(narrative: Rec | null): { id: string; summary?: string; storybeats?: { sequence?: number; storybeat_id: string }[] }[] {
  const storytelling = isRec(narrative?.storytelling) ? narrative!.storytelling : null
  const moments = Array.isArray(storytelling?.moments) ? storytelling!.moments : []
  return moments.filter(isRec).filter((m) => typeof m.id === "string") as never
}

function notesOf(report: Rec | null): CrossingNoteView[] | undefined {
  const notes = Array.isArray(report?.notes) ? report!.notes : null
  return notes ? (notes.filter(isRec) as unknown as CrossingNoteView[]) : undefined
}

/** One crossing folder as a belt, or null when it holds no belt. */
function crossingFolderBelt(episodeFolder: string, dir: string, rel: string, at: string): BeltData | null {
  const belt = readJson(path.join(dir, "belt.json"))
  if (!belt || !isRec(belt.notation) || !Array.isArray(belt.anchors)) return null
  const doc = readJson(path.join(dir, "narrative.ncp.json"))
  const source = doc ? threadSource(doc) : null
  const sourceAt = source ? episodeAddress(source) : null
  const readme = fs.existsSync(path.join(dir, "README.md"))
  const run = rel.split("/").length > 2 ? ` · ${rel.split("/").slice(-1)[0]}` : " · first run"
  return beltDataFrom({
    key: `${episodeFolder}/${rel}`,
    belt: belt as never,
    moments: momentsOf(doc ? narrativeOf(doc) : null),
    momentKind: source ? "thread" : "moment",
    notes: notesOf(readJson(path.join(dir, "crossing.json"))),
    address: `${at}/${rel}/${readme ? "README.md" : "belt.json"}`,
    caption: `${String(belt.title ?? "A crossing")}${run}${source ? `, read from ${sourceAt}'s threads` : ""}`,
    ...(sourceAt ? { momentAddress: (id: string) => `${sourceAt}/threads.yaml#${id}` } : {}),
  })
}

/** Every belt under an episode's `crossings/`, first runs before their reruns. */
export function crossingBeltsOf(episodeFolder: string): BeltData[] {
  let dir: string
  try {
    dir = resolveEpisodeDir(episodeFolder, { root: chronicleRoot() }).dir
  } catch {
    return []
  }
  const crossings = path.join(dir, "crossings")
  let names: string[] = []
  try {
    names = fs.readdirSync(crossings, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).map((d) => d.name).sort()
  } catch {
    return []
  }
  const at = episodeAddress(episodeFolder)
  const out: BeltData[] = []
  for (const name of names) {
    const folder = path.join(crossings, name)
    const first = crossingFolderBelt(episodeFolder, folder, `crossings/${name}`, at)
    if (first) out.push(first)
    for (const sub of fs.readdirSync(folder, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).map((d) => d.name).sort()) {
      const rerun = crossingFolderBelt(episodeFolder, path.join(folder, sub), `crossings/${name}/${sub}`, at)
      if (rerun) out.push(rerun)
    }
  }
  return out
}

/** The belts built from one episode's thread record, wherever their crossing is kept. */
export function beltsFromThreadsOf(threadEpisodeFolder: string): BeltData[] {
  const root = chronicleRoot()
  const out: BeltData[] = []
  for (const episode of listEpisodes({ root })) {
    let dir: string
    try {
      dir = resolveEpisodeDir(episode.episodePath, { root }).dir
    } catch {
      continue
    }
    if (!fs.existsSync(path.join(dir, "crossings"))) continue
    for (const belt of crossingBeltsOf(episode.episodePath)) {
      if (belt.caption?.includes(`, read from ${episodeAddress(threadEpisodeFolder)}'s threads`)) out.push(belt)
    }
  }
  return out
}

/** A desk's own crossing (`desk/<key>.crossing.json`) as a belt read by act. */
export function deskBeltOf(crossing: unknown, key: string, deskAddress: string): BeltData | null {
  if (!isRec(crossing) || !isRec(crossing.belt)) return null
  const ncp = isRec(crossing.ncp) && isRec(crossing.ncp.document) ? crossing.ncp.document : null
  const report = isRec(crossing.report) ? crossing.report : null
  const moments = momentsOf(ncp ? narrativeOf(ncp) : null).map((m) => ({ ...m, id: m.id, summary: m.summary }))
  return beltDataFrom({
    key: `desk:${key}`,
    belt: crossing.belt as never,
    moments,
    momentKind: "act",
    notes: notesOf(report),
    address: deskAddress,
    caption: "The desk's three acts, as the bridge carried them",
  })
}
