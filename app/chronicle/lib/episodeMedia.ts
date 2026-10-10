/**
 * What an episode room shows of its pictures and made media (jgwill/Miadi#743):
 * the cover `episode.yaml` names, every image under the room with the record
 * beside it, and each Deep Diver notebook `episode.yaml` cites under
 * `notebooks:` (infographic, video overview, report), read from the notebook's
 * own `manifest.json` in `captures/notebook-<id>/`.
 *
 * Server-only. Reads one vessel through @miadi/episode-vessel; it walks no
 * other folder.
 */

import fs from "node:fs"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { isEpisodeMediaRole, type EpisodeMediaRecord, type EpisodeMediaRole } from "@miadi/episodic-memory-schema"
import { readEpisodeNotebooks, notebookFolder } from "@miadi/episodic-memory-schema"
import { isOutsideTheRoom, listEpisodeFiles, readEpisodeSummary, resolveEpisodeDir } from "@miadi/episode-vessel"
import { episodeFileUrl } from "./episodeImage"
import { chronicleRoot } from "./getManifest"
import { readMediaRecord } from "@/lib/chronicle-images"

export interface RoomImageView {
  path: string
  url: string
  role: EpisodeMediaRole
  record: EpisodeMediaRecord | null
  credit: string | null
}

export interface RoomNotebookItem {
  kind: "infographic" | "video" | "audio" | "report" | "other"
  title: string
  path: string
  url: string
  bytes?: number
  durationSeconds?: number
}

export interface RoomNotebookView {
  id: string
  /** The notebook itself, on Gemini Notebook. */
  url?: string
  path: string
  madeBy?: string
  sources: string[]
  added?: string
  items: RoomNotebookItem[]
  /** The notebook folder's README, when it has one. */
  readme?: string
}

export interface EpisodeMediaView {
  cover: RoomImageView | null
  images: RoomImageView[]
  notebooks: RoomNotebookView[]
}

const EMPTY: EpisodeMediaView = { cover: null, images: [], notebooks: [] }

/** A picture with no record still has a place: a frame of a screenwalk by its folder, otherwise "other". */
function roleOf(file: string, record: EpisodeMediaRecord | null): EpisodeMediaRole {
  if (record?.role && isEpisodeMediaRole(record.role)) return record.role
  if (/^images\/screenwalk-[^/]+\//.test(file)) return "still"
  return "other"
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

const FAMILY: Record<string, RoomNotebookItem["kind"]> = {
  infographic: "infographic",
  "video overview": "video",
  "audio overview": "audio",
  reports: "report",
  report: "report",
}

function kindOfFile(name: string): RoomNotebookItem["kind"] {
  if (/\.(png|jpe?g|webp|gif|avif)$/i.test(name)) return "infographic"
  if (/\.(mp4|webm|mov)$/i.test(name)) return "video"
  if (/\.(m4a|mp3|wav|ogg|opus)$/i.test(name)) return "audio"
  if (/\.md$/i.test(name)) return "report"
  return "other"
}

/** The notebook's files the room can open: its manifest's downloads, found in the folder or its keep/. */
function notebookItems(episode: string, dir: string, folder: string, files: string[]): RoomNotebookItem[] {
  const items: RoomNotebookItem[] = []
  const inRoom = (rel: string) => !isOutsideTheRoom(rel) && fs.existsSync(path.join(dir, ...rel.split("/")))
  const locate = (name: string) => [`${folder}/${name}`, `${folder}/keep/${name}`].find(inRoom)
  let manifest: { downloads?: unknown[] } | null = null
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, folder, "manifest.json"), "utf8"))
  } catch {
    manifest = null
  }
  for (const raw of Array.isArray(manifest?.downloads) ? manifest!.downloads! : []) {
    const d = raw as Record<string, unknown>
    const name = path.posix.basename(str(d.path) ?? "")
    const rel = name ? locate(name) : undefined
    if (!rel) continue
    const family = FAMILY[(str(d.family_label) ?? "").toLowerCase()] ?? kindOfFile(name)
    const media = (d.media ?? {}) as Record<string, unknown>
    items.push({
      kind: family,
      title: str(d.title) ?? name,
      path: rel,
      url: episodeFileUrl(episode, rel),
      ...(typeof d.size === "number" ? { bytes: d.size } : {}),
      ...(typeof media.duration_seconds === "number" ? { durationSeconds: media.duration_seconds } : {}),
    })
  }
  // A notebook carried without DeepDiver's manifest is still shown from the files episode.yaml lists.
  if (items.length === 0) {
    for (const name of files) {
      const rel = locate(name.replace(/^keep\//, "")) ?? (inRoom(`${folder}/${name}`) ? `${folder}/${name}` : undefined)
      const kind = kindOfFile(name)
      if (!rel || kind === "other") continue
      items.push({ kind, title: path.posix.basename(name), path: rel, url: episodeFileUrl(episode, rel) })
    }
  }
  const order: RoomNotebookItem["kind"][] = ["infographic", "video", "audio", "report", "other"]
  return items.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
}

function readNotebooks(episode: string, dir: string): RoomNotebookView[] {
  let meta: unknown = null
  try {
    meta = load(fs.readFileSync(path.join(dir, "episode.yaml"), "utf8"), { schema: JSON_SCHEMA })
  } catch {
    return []
  }
  // The typed reader (jgwill/miadi-orchestration-kit#80, A1): the list first, then a
  // notebook URL in references:. A notebook the episode keeps no files for is still shown.
  const out: RoomNotebookView[] = []
  for (const n of readEpisodeNotebooks(meta)) {
    const folder = n.path ?? notebookFolder(n.id)
    const kept = fs.existsSync(path.join(dir, ...folder.split("/")))
    out.push({
      id: n.id,
      url: n.url,
      path: folder,
      ...(n.made_by ? { madeBy: n.made_by } : {}),
      sources: n.sources ?? [],
      ...(n.added ? { added: n.added } : {}),
      items: kept ? notebookItems(episode, dir, folder, n.files ?? []) : [],
      ...(kept && fs.existsSync(path.join(dir, folder, "README.md")) ? { readme: `${folder}/README.md` } : {}),
    })
  }
  return out
}

export async function readEpisodeMedia(episode: string): Promise<EpisodeMediaView> {
  const options = { root: chronicleRoot() }
  let dir: string
  try {
    dir = resolveEpisodeDir(episode, options).dir
  } catch {
    return EMPTY
  }
  const images: RoomImageView[] = listEpisodeFiles(episode, {
    ...options,
    // A notebook's infographic is shown with its notebook, not twice.
    include: (rel, kind) => kind === "image" && !rel.startsWith("captures/") && !isOutsideTheRoom(rel),
  }).map((file) => {
    const { record, credit } = readMediaRecord(episode, file.relativePath, options)
    return { path: file.relativePath, url: episodeFileUrl(episode, file.relativePath), role: roleOf(file.relativePath, record), record, credit }
  })
  const coverPath = readEpisodeSummary(episode, options).cover
  const cover = coverPath ? (images.find((image) => image.path === coverPath) ?? null) : null
  return { cover, images, notebooks: readNotebooks(episode, dir) }
}
