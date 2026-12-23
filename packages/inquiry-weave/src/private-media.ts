/**
 * What people record in private stays out of the factory's media storage: takes, captures, what is said in a
 * ceremony, a companion's voice. This is the one function that decides it, for Miadi's delivery door, for the media
 * door's own `PUT /o` and for the `miadi-media` command (jgwill/Miadi#1218, jgwill/Miadi#1390).
 *
 * It reads what the piece is said to be, how it is named, and its bytes: a file of the same size and the same
 * SHA-256 under a `captures/`, `ceremonies/` or `companion/` folder of the Chronicle, or under a folder the host
 * names in MIADI_PRIVATE_MEDIA_DIRS, is that recording whatever it is called now. Case does not matter, and a link
 * is followed to what it names. When a folder cannot be read the comparison did not run, and the piece is refused.
 *
 * A recording that was cut or converted has other bytes and passes. The person who approves reads the file's name.
 */

import { createHash } from "node:crypto"
import { createReadStream, type Dirent } from "node:fs"
import { readdir, readlink, realpath, stat } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { DEFAULT_CHRONICLE_ROOT } from "./env.js"

export interface PrivateMediaPlaces {
  chronicleRoot?: string
  /** More folders whose files are private, whole: absolute paths on this host. */
  folders?: readonly string[]
}

export interface PrivateMediaInput {
  nature?: unknown
  /** Everything the piece is called: its file's name, its title, its short name. */
  names?: readonly (string | undefined)[]
  /** The file on this host, when there is one: its path counts as a name, and its bytes are read from it. */
  file?: string
  /** The bytes, when the file is not on this host yet. */
  sha256?: string
  bytes?: number
}

export interface PrivateMediaRefusal {
  /** `private`: it is a recording, or is said or named as one. `not_compared`: a folder could not be read. */
  code: "private" | "not_compared"
  /** For a person. It gives no path of this host. */
  reason: string
  /** Where on this host, for its own log or its own terminal, never for an answer that leaves it. */
  at?: string
}

const PRIVATE_FOLDERS = new Set(["captures", "ceremonies", "companion"])
/** Folders that hold no recording, and thousands of files. */
const PASSED_OVER = new Set([".git", "node_modules"])
/** A phone take is named by its moment: 261223142537.m4a. */
const TAKE_NAME = /^(?:take[-_ ]?)?\d{12}(?:[-_.][^/]*)?$/i

const segments = (path: string) => path.split(/[\\/]+/).map((p) => p.trim())
const isPrivateFolder = (name: string) => PRIVATE_FOLDERS.has(name.trim().toLowerCase())

/** Where this host keeps private recordings: MIADI_CHRONICLE_ROOT, and MIADI_PRIVATE_MEDIA_DIRS (paths separated by a colon). */
export function privateMediaPlaces(env: Readonly<Record<string, string | undefined>> = process.env): PrivateMediaPlaces {
  return {
    chronicleRoot: env.MIADI_CHRONICLE_ROOT?.trim() || DEFAULT_CHRONICLE_ROOT,
    folders: (env.MIADI_PRIVATE_MEDIA_DIRS ?? "").split(":").map((p) => p.trim()).filter(Boolean),
  }
}

/** Why something is not stored or delivered, read from what it is said to be and how it is named alone. */
export function mediaRefusal(input: { nature?: unknown; names?: readonly (string | undefined)[] }): string | null {
  if (input.nature !== "rendering") return "Only a finished piece is delivered: say nature rendering. A take, a capture, a ceremony file or a companion's voice is not delivered here."
  for (const name of input.names ?? []) {
    if (!name) continue
    const parts = segments(name)
    if (parts.some(isPrivateFolder)) return `${name} is under a folder whose files stay private: takes, captures and what is said in ceremonies are not delivered here.`
    if (TAKE_NAME.test(parts[parts.length - 1]!)) return `${name} is named as a take, by the moment it was recorded. A take is not delivered here.`
  }
  return null
}

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code
/** A file or a folder that went away while the others were read is no longer there to compare. */
const wentAway = (error: unknown): null => {
  if (codeOf(error) === "ENOENT") return null
  throw error
}
const leadsNowhere = (at: string) => (error: unknown): never => {
  throw codeOf(error) === "ENOENT" ? Object.assign(new Error(`${at} leads nowhere.`), { code: "a link leads nowhere", path: at }) : error
}

/** Every private file of this size. Throws when a folder that may hold one cannot be read. */
async function privateFilesOf(size: number, places: PrivateMediaPlaces): Promise<string[]> {
  if (!places.chronicleRoot) throw Object.assign(new Error("No Chronicle is configured."), { code: "no chronicle is configured" })
  const found = new Set<string>()
  const visited = new Set<string>()

  async function read(folder: string, inside: boolean): Promise<void> {
    await readReal(await realpath(folder), inside, false)
  }

  async function readReal(real: string, inside: boolean, mayGoAway: boolean): Promise<void> {
    // A link may lead back to where it is: a real folder is read once as itself, and once as a private one.
    const visit = `${inside ? "private" : "open"}:${real}`
    if (visited.has(visit)) return
    visited.add(visit)
    const entries = await readdir(real, { withFileTypes: true }).catch((error) => (mayGoAway ? wentAway(error) : Promise.reject(error)))
    if (!entries) return
    await Promise.all(entries.map((entry) => look(real, entry, inside)))
  }

  async function look(folder: string, entry: Dirent, inside: boolean): Promise<void> {
    const at = join(folder, entry.name)
    const isPrivate = inside || isPrivateFolder(entry.name)
    if (entry.isDirectory()) {
      if (isPrivate || !PASSED_OVER.has(entry.name)) await readReal(at, isPrivate, true)
      return
    }
    if (entry.isSymbolicLink()) {
      const target = await realpath(at).catch(async () => resolve(dirname(at), await readlink(at)))
      if (!isPrivate && !segments(target).some(isPrivateFolder)) return
      // A link that leads nowhere is not a file that went away: what it named cannot be compared.
      const named = await stat(at).catch(leadsNowhere(at))
      if (named.isDirectory()) await read(at, true)
      else if (named.isFile() && named.size === size) found.add(target)
      return
    }
    if (!inside || !entry.isFile()) return
    const file = await stat(at).catch(wentAway)
    if (file?.size === size) found.add(at)
  }

  await Promise.all([read(places.chronicleRoot, false), ...(places.folders ?? []).map((folder) => read(folder, true))])
  return [...found]
}

async function sha256Of(file: string): Promise<string> {
  const hash = createHash("sha256")
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer)
  return hash.digest("hex")
}

/** Why this piece is not stored, or null when nothing says it is private. */
export async function refusePrivateMedia(input: PrivateMediaInput, places: PrivateMediaPlaces): Promise<PrivateMediaRefusal | null> {
  const file = input.file === undefined ? undefined : resolve(input.file)
  const said = mediaRefusal({ nature: input.nature, names: [...(input.names ?? []), ...(file ? [file, await realpath(file)] : [])] })
  if (said) return { code: "private", reason: said }
  try {
    const size = file ? (await stat(file)).size : input.bytes
    const alike = size === undefined ? [] : await privateFilesOf(size, places)
    const sha256 = alike.length ? (input.sha256 ?? (file ? await sha256Of(file) : undefined)) : undefined
    for (const kept of alike) {
      if ((await sha256Of(kept).catch(wentAway)) === sha256) {
        return { code: "private", reason: "This file is a private recording: a take, a capture, a ceremony's file or a companion's voice. It is not stored, whatever it is named.", at: kept }
      }
    }
    return null
  } catch (error) {
    return {
      code: "not_compared",
      reason: `This file could not be compared with the private recordings, because one of their folders cannot be read (${codeOf(error) ?? "unknown"}). Nothing was stored. Tell whoever keeps this Miadi.`,
      at: (error as NodeJS.ErrnoException | null)?.path ?? (error instanceof Error ? error.message : String(error)),
    }
  }
}
