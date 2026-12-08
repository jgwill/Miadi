/**
 * A drawing kept in an episode, read for Weaverbird (rispecs/shared-drawing/SPEC.md, phase 2).
 *
 * The same door as a drawing kept in a repository (./repo-drawing.ts): an agent names it by its
 * chronicle address, and a person opens the same address on the canvas.
 *
 *   miadi-chronicle://587/diagrams/interpretation-layer.erdf.json
 *   miadi-chronicle://2026-12-03-episode-587-the-threshold-in-practice-…/diagrams/read-gate.dmdf.json
 *
 * The episode is named by its number or its folder. A number several episodes share opens the
 * first folder by name, as the room does (app/chronicle/lib/resolveRef.ts), and the answer names
 * the others. The file is read from `<episode>/diagrams/` with the room's limits
 * (app/chronicle/lib/drawings.ts): a file there, never a link, at most 1.5 MB. The marks people and
 * agents left beside it come with it, to read; they are made in the room's full-screen view.
 *
 * The episode's audience holds: the caller says which folders are hidden from it
 * (`episodeHiddenFromRequest`), and a hidden episode's drawing answers as one that is not there.
 *
 * Server-only.
 */

import fs from "node:fs"
import path from "node:path"
import { parseEpisodeFolder } from "@miadi/episode-vessel"
import { parseMiadiChronicleUri } from "@miadi/inquiry-weave/references"
import type { Mark } from "@miadi/stateloom-protocol"
import { DRAWING_FILE, episodeDiagramsDir, readDrawingMarks } from "@/app/chronicle/lib/drawings"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { ADDRESS_HINT, MAX_DRAWING_BYTES, WEAVERBIRD_FILE, drawingNameOf, unwrapDrawing, weaverbirdKind, type Refusal, type WeaverbirdKind } from "./repo-drawing"

export interface EpisodeDrawingAddress {
  /** The address written back with `//`, as the terminal links it. */
  address: string
  /** The episode as written: a number or a folder name. */
  episode: string
  /** The file inside `<episode>/diagrams/`. */
  file: string
  kind: WeaverbirdKind
}

export interface EpisodeDrawing {
  /** Where the drawing is kept: an episode here, a repository in ./repo-drawing.ts. */
  from: "episode"
  address: string
  kind: WeaverbirdKind
  /** The drawing's own name (`settings.name`), else the file's stem. */
  name: string
  /** The document as the canvases draw it. */
  definition: unknown
  bytes: number
  /** The marks left on it (its sidecar), to read. */
  marks: Mark[]
  source: {
    /** The episode's folder. */
    episode: string
    number: number
    file: string
    /** Other episodes with the same number; the first by name was opened. */
    alternates?: string[]
    /** Where a person opens it in the episode: full screen when the room shows this kind, else the room. */
    url: string
    /** True when `url` opens the drawing full screen, where marks are made. */
    full: boolean
  }
}

export function isEpisodeDrawingAddress(address: string): boolean {
  return /^miadi-chronicle:/i.test(address.trim())
}

/** `miadi-chronicle://<episode>/diagrams/<file>`, the episode a number or a folder name. */
export function parseEpisodeDrawingAddress(address: string): { ok: true; value: EpisodeDrawingAddress } | Refusal {
  const parsed = parseMiadiChronicleUri(address.trim())
  if (!parsed) return { ok: false, status: 400, error: "Not a miadi-chronicle:// address", hint: ADDRESS_HINT }
  const [episode, room, file] = parsed.segments
  if (parsed.segments.length !== 3 || room !== "diagrams" || !episode || !file) {
    return { ok: false, status: 400, error: "Not an episode's drawing: miadi-chronicle://<episode>/diagrams/<file>", hint: ADDRESS_HINT }
  }
  if (!/^\d{1,6}$/.test(episode) && !parseEpisodeFolder(episode)) {
    return { ok: false, status: 400, error: `Not an episode: ${episode} (an episode is named by its number or its folder)`, hint: ADDRESS_HINT }
  }
  const kind = WEAVERBIRD_FILE.test(file) ? weaverbirdKind(file) : null
  if (!kind) return { ok: false, status: 400, error: "Not a drawing: a drawing's file ends in .smdf.json, .erdf.json, .sqdf.json, .dmdf.json or .sysdf.json", hint: ADDRESS_HINT }
  return { ok: true, value: { address: `miadi-chronicle://${episode}/diagrams/${file}`, episode, file, kind } }
}

/** The folder an episode's number or name opens, and the others its number names. Null when none. */
export function episodeFolderOf(episode: string, root: string = chronicleRoot()): { folder: string; number: number; alternates?: string[] } | null {
  let names: string[]
  try {
    names = fs.readdirSync(/*turbopackIgnore: true*/ root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  } catch {
    return null
  }
  const folders = names.flatMap((name) => {
    const parsed = parseEpisodeFolder(name)
    return parsed ? [{ name, number: parsed.number }] : []
  })
  const exact = folders.find((f) => f.name === episode)
  if (exact) return { folder: exact.name, number: exact.number }
  if (!/^\d+$/.test(episode)) return null
  const n = parseInt(episode, 10)
  const same = folders.filter((f) => f.number === n).map((f) => f.name).sort((a, b) => a.localeCompare(b))
  if (same.length === 0) return null
  return { folder: same[0]!, number: n, ...(same.length > 1 ? { alternates: same.slice(1) } : {}) }
}

export interface EpisodeReadOptions {
  /** True when this episode's folder is hidden from the caller (its audience). */
  hidden?: (folder: string) => boolean | Promise<boolean>
}

export async function readEpisodeDrawing(address: EpisodeDrawingAddress, options: EpisodeReadOptions = {}): Promise<{ ok: true; drawing: EpisodeDrawing } | Refusal> {
  const found = episodeFolderOf(address.episode)
  if (!found || (options.hidden && (await options.hidden(found.folder)))) return { ok: false, status: 404, error: `No episode ${address.episode}` }
  const dir = episodeDiagramsDir(found.folder)
  const room = { url: `/chronicle/${encodeURIComponent(found.folder)}`, number: found.number }
  const missing: Refusal = { ok: false, status: 404, error: `No such drawing in episode ${found.number}: ${address.file}`, room }
  if (!dir) return missing
  const file = path.join(/*turbopackIgnore: true*/ dir, address.file)
  try {
    if (fs.lstatSync(dir).isSymbolicLink()) return missing
    const stat = fs.lstatSync(file)
    // A link is not a drawing the episode keeps.
    if (!stat.isFile()) return missing
    if (stat.size > MAX_DRAWING_BYTES) return { ok: false, status: 413, error: "The drawing is larger than 1.5 MB", room }
  } catch {
    return missing
  }
  let text: string
  let raw: unknown
  try {
    text = fs.readFileSync(file, "utf-8")
    raw = JSON.parse(text)
  } catch {
    return { ok: false, status: 422, error: "The drawing does not parse as JSON", room }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, status: 422, error: "The drawing is not a document", room }

  const definition = unwrapDrawing(address.kind, raw)
  const full = DRAWING_FILE.test(address.file)
  return {
    ok: true,
    drawing: {
      from: "episode",
      address: address.address,
      kind: address.kind,
      name: drawingNameOf(definition, address.file),
      definition,
      bytes: Buffer.byteLength(text, "utf8"),
      marks: readDrawingMarks(dir, address.file),
      source: {
        episode: found.folder,
        number: found.number,
        file: address.file,
        ...(found.alternates ? { alternates: found.alternates } : {}),
        url: full ? `${room.url}?diagram=${encodeURIComponent(address.file)}` : room.url,
        full,
      },
    },
  }
}
