// What the author can cite from the episode the desk is open in: its plot
// threads, its takes, the reviews, notebooks, prototypes and foundations it
// holds, its compaction checkpoints and crossings. Each item is an address the
// open door resolves, with a little text for the author to read. The desk
// never copies that text into a card; the author cites the address.
//
// Only the desk's own episode is listed. The page that shows this is behind
// the studio's reader gate.
import fs from "node:fs"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import type { DeskEpisode } from "./desk-store"

export type BackstageKind = "episode" | "thread" | "take" | "review" | "notebook" | "prototype" | "foundation" | "checkpoint" | "crossing"

export interface BackstageItem {
  kind: BackstageKind
  address: string
  label: string
  /** A little of what the address holds, for reading. Never written into a card. */
  excerpt?: string
  /** For a thread: its beats, as the record keeps them, with the day and session when the record names them. */
  beats?: { ref: string; what: string; date?: string; session?: string }[]
  /** For a thread: its state; for a take: its date. */
  note?: string
}

const MAX_TAKES = 40
const EXCERPT = 420

function clip(text: string, length = EXCERPT): string {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length > length ? `${flat.slice(0, length - 1)}…` : flat
}

function readYaml(file: string): Record<string, unknown> | null {
  try {
    const value = load(fs.readFileSync(file, "utf8"), { schema: JSON_SCHEMA })
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const list = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v): v is Record<string, unknown> => !!v && typeof v === "object") : []
const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

/** `261016125614` → `2026-10-16 12:56`. */
function takeDate(id: string): string | undefined {
  const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(id)
  return m ? `20${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : undefined
}

function threads(dir: string, at: string): BackstageItem[] {
  const record = readYaml(path.join(dir, "threads.yaml"))
  return list(record?.threads).flatMap((thread) => {
    const code = str(thread.code)
    if (!code) return []
    return [
      {
        kind: "thread" as const,
        address: `${at}/threads.yaml#${code}`,
        label: `${code} · ${str(thread.thread) ?? "thread"}`,
        excerpt: str(thread.wanted_result) ? clip(String(thread.wanted_result)) : undefined,
        note: str(thread.state),
        beats: list(thread.beats).map((beat) => {
          const date = str(beat.date) ?? str(beat.at)
          const session = str(beat.session)
          return { ref: String(beat.ref ?? ""), what: String(beat.what ?? ""), ...(date ? { date } : {}), ...(session ? { session } : {}) }
        }),
      },
    ]
  })
}

/** A take's transcript is outside the room: read only by those the room's file reader admits. */
function takes(dir: string, at: string, transcripts: boolean): BackstageItem[] {
  const captures = path.join(dir, "captures")
  let names: string[] = []
  try {
    names = fs.readdirSync(captures).filter((name) => /^\d{12}$/.test(name))
  } catch {
    return []
  }
  return names
    .sort()
    .reverse()
    .slice(0, MAX_TAKES)
    .flatMap((id) => {
      const folder = path.join(captures, id)
      let transcript: string | undefined
      try {
        const file = fs.readdirSync(folder).find((name) => /^transcription_.*\.txt$/.test(name))
        if (file) transcript = fs.readFileSync(path.join(folder, file), "utf8")
      } catch {
        return []
      }
      if (transcript === undefined) return []
      return [
        {
          kind: "take" as const,
          address: `${at}/captures/${id}`,
          label: `Take ${id}`,
          excerpt: transcripts ? clip(transcript) : "The transcript opens to those who can write in this episode.",
          note: takeDate(id),
        },
      ]
    })
}

function checkpoints(dir: string, at: string): BackstageItem[] {
  const root = path.join(dir, "compaction")
  let names: string[] = []
  try {
    names = fs.readdirSync(root).filter((name) => /^checkpoint-/.test(name)).sort()
  } catch {
    return []
  }
  const layers = ["human-abstract.md", "terminology-ledger.md", "machine-handoff.yaml"]
  return names.flatMap((checkpoint) =>
    layers
      .filter((layer) => fs.existsSync(path.join(root, checkpoint, layer)))
      .map((layer) => {
        let excerpt: string | undefined
        if (layer === "human-abstract.md") {
          try {
            excerpt = clip(fs.readFileSync(path.join(root, checkpoint, layer), "utf8"))
          } catch {}
        }
        return { kind: "checkpoint" as const, address: `${at}/compaction/${checkpoint}/${layer}`, label: `${checkpoint} · ${layer}`, excerpt }
      }),
  )
}

function crossings(dir: string, at: string): BackstageItem[] {
  const root = path.join(dir, "crossings")
  let names: string[] = []
  try {
    names = fs.readdirSync(root).filter((name) => fs.existsSync(path.join(root, name, "README.md"))).sort()
  } catch {
    return []
  }
  return names.map((name) => {
    let excerpt: string | undefined
    try {
      excerpt = clip(fs.readFileSync(path.join(root, name, "README.md"), "utf8"))
    } catch {}
    return { kind: "crossing" as const, address: `${at}/crossings/${name}/README.md`, label: `Crossing · ${name}`, excerpt }
  })
}

/** Everything the desk's episode holds that the author can cite, in the order an author meets it. */
export function backstageOf(episode: DeskEpisode, options: { transcripts: boolean }): BackstageItem[] {
  const dir = resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir
  const at = episode.address
  const manifest = readYaml(path.join(dir, "episode.yaml")) ?? {}
  const items: BackstageItem[] = [{ kind: "episode", address: at, label: `Episode ${episode.number} · ${episode.title}`, excerpt: str(manifest.goal) }]

  items.push(...threads(dir, at))
  items.push(...takes(dir, at, options.transcripts))
  for (const review of list(manifest.reviews)) {
    const id = str(review.id)
    if (!id) continue
    const version = typeof review.version === "number" ? `?v=${review.version}` : ""
    items.push({ kind: "review", address: `miadi-review:${id}${version}`, label: str(review.title) ?? `Review ${id.slice(0, 8)}`, note: str(review.relation) })
  }
  for (const notebook of list(manifest.notebooks)) {
    const id = str(notebook.id)
    if (id) items.push({ kind: "notebook", address: `miadi-notebook:${id}`, label: str(notebook.title) ?? `Notebook ${id.slice(0, 8)}`, note: str(notebook.relation) })
  }
  for (const prototype of list(manifest.prototypes)) {
    const id = str(prototype.id)
    if (id) items.push({ kind: "prototype", address: `miadi-prototype:${id}`, label: str(prototype.title) ?? id, note: str(prototype.relation) })
  }
  for (const foundation of list(manifest.foundations)) {
    const slug = str(foundation.slug)
    if (!slug) continue
    const address = foundation.source === "episode" ? `${at}/foundations/${slug}` : `miadi-foundation:${slug}`
    items.push({ kind: "foundation", address, label: str(foundation.title) ?? slug, note: str(foundation.relation) })
  }
  items.push(...checkpoints(dir, at))
  items.push(...crossings(dir, at))
  return items
}
