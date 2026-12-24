/**
 * An episode's drawings, for the room's Diagrams section (jgwill/smcraft Specs 80–84).
 *
 * Every state machine (`.smdf.json`), entity-relationship diagram (`.erdf.json`) and
 * scenario (`.sqdf.json`) under `<episode>/diagrams/`, each with the marks people and
 * agents left on it (its sidecar, `<name>.<kind>.marks.json`), and the systems
 * (`.sysdf.json`) that group them. Drawings a system lists come first, in its order.
 *
 * Where the file LIVES is the relationship (jgwill/Miadi#593): the loom opens the same
 * files, its agents read the same sidecars. Server-only. Never throws: a drawing that
 * does not read is left out, a folder that is not there is no drawings.
 */

import fs from "node:fs"
import path from "node:path"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { readMarksFile, type Mark } from "@miadi/stateloom-protocol"
import { chronicleRoot } from "./getManifest"

export type DrawingKind = "machine" | "erd" | "sequence" | "decision"

export interface EpisodeDrawing {
  /** File name inside `<episode>/diagrams/`. */
  file: string
  /** Absolute path: what the loom opens, what an agent names. */
  path: string
  kind: DrawingKind
  /** The drawing's own name (`settings.name`), else the file's stem. */
  name: string
  /** The document as the canvases draw it. */
  definition: unknown
  marks: Mark[]
  /** The system that lists it, by its name. */
  system?: string
}

export interface EpisodeSystem {
  file: string
  path: string
  name: string
  /** Member file names, in the system's order. */
  members: string[]
}

export interface FolderDrawings {
  /** Absolute path of the folder that holds them. */
  dir: string
  drawings: EpisodeDrawing[]
  systems: EpisodeSystem[]
}

export interface EpisodeDrawings extends FolderDrawings {
  episode: string
}

/** A drawing's file name as this room and its marks route accept it. */
export const DRAWING_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(smdf|erdf|sqdf)\.json$/
const SYSTEM_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.sysdf\.json$/
const MAX_BYTES = 1_500_000

/** The same for a ceremony's drawings (lib/ceremony-drawings.ts), decision models included. */
export const CEREMONY_DRAWING_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(smdf|erdf|sqdf|dmdf)\.json$/

const KIND_OF: Record<string, DrawingKind> = { smdf: "machine", erdf: "erd", sqdf: "sequence", dmdf: "decision" }

export function drawingKind(file: string, accepts: RegExp = DRAWING_FILE): DrawingKind | null {
  const m = accepts.exec(file)
  return m ? KIND_OF[m[1]!] ?? null : null
}

/** `wave.smdf.json` → `wave.smdf.marks.json`: the loom's own rule (Spec 83, `marksPathOf`). */
export function marksFileOf(file: string): string {
  return file.replace(/\.json$/i, ".marks.json")
}

/** `<root>/<episode>/diagrams/`, when the episode is a real folder under the root; else null. */
export function episodeDiagramsDir(episode: string): string | null {
  try {
    return path.join(resolveEpisodeDir(episode, { root: chronicleRoot() }).dir, "diagrams")
  } catch {
    return null
  }
}

function readJson(file: string): unknown {
  const stat = fs.lstatSync(file)
  if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error("not a readable drawing")
  return JSON.parse(fs.readFileSync(file, "utf-8"))
}

/** The marks beside a drawing; none when there is no sidecar or it does not read. */
export function readDrawingMarks(dir: string, file: string): Mark[] {
  try {
    return readMarksFile(readJson(path.join(dir, marksFileOf(file))), file).marks
  } catch {
    return []
  }
}

/** A state machine may be written wrapped (`{ stateMachine }`); the canvas draws the machine itself. */
function unwrap(kind: DrawingKind, raw: unknown): unknown {
  if (kind !== "machine" || !raw || typeof raw !== "object") return raw
  const o = raw as Record<string, unknown>
  return o.stateMachine ?? o.definition ?? raw
}

function nameOf(def: unknown, file: string): string {
  const settings = (def as { settings?: { name?: unknown } } | null)?.settings
  return typeof settings?.name === "string" && settings.name.trim() ? settings.name : file.replace(/\.(smdf|erdf|sqdf|dmdf)\.json$/i, "")
}

export function readEpisodeDrawings(episode: string): EpisodeDrawings | null {
  const dir = episodeDiagramsDir(episode)
  const read = dir ? readDrawingsIn(dir) : null
  return read ? { episode, ...read } : null
}

/** The drawings of one folder, with their marks and systems. Null when the folder is not there or is a link. */
export function readDrawingsIn(dir: string, accepts: RegExp = DRAWING_FILE): FolderDrawings | null {
  let names: string[]
  try {
    if (fs.lstatSync(dir).isSymbolicLink()) return null
    names = fs.readdirSync(dir)
  } catch {
    return null
  }

  const systems: EpisodeSystem[] = []
  for (const file of names.filter((n) => SYSTEM_FILE.test(n)).sort()) {
    try {
      const def = readJson(path.join(/*turbopackIgnore: true*/ dir, file)) as { settings?: { name?: unknown }; members?: { path?: unknown }[] }
      const members = (Array.isArray(def?.members) ? def.members : [])
        .map((m) => (typeof m?.path === "string" ? m.path : ""))
        // Members kept in the same folder: a path elsewhere is the loom's to open.
        .filter((p) => accepts.test(p))
      const name = typeof def?.settings?.name === "string" ? def.settings.name : file.replace(/\.sysdf\.json$/i, "")
      systems.push({ file, path: path.join(/*turbopackIgnore: true*/ dir, file), name, members })
    } catch {
      // A system that does not read groups nothing; its drawings still show.
    }
  }

  const drawings: EpisodeDrawing[] = []
  for (const file of names.filter((n) => accepts.test(n))) {
    const kind = drawingKind(file, accepts)!
    try {
      const definition = unwrap(kind, readJson(path.join(/*turbopackIgnore: true*/ dir, file)))
      const system = systems.find((s) => s.members.includes(file))
      drawings.push({
        file,
        path: path.join(/*turbopackIgnore: true*/ dir, file),
        kind,
        name: nameOf(definition, file),
        definition,
        marks: readDrawingMarks(dir, file),
        ...(system ? { system: system.name } : {}),
      })
    } catch {
      // Unreadable or too large: left out of the room, still on disk for the loom.
    }
  }

  // A system's members first, in its order; the rest by name.
  const order = systems.flatMap((s) => s.members)
  const rank = (d: EpisodeDrawing) => {
    const i = order.indexOf(d.file)
    return i < 0 ? order.length : i
  }
  drawings.sort((a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file))

  return { dir, drawings, systems }
}
