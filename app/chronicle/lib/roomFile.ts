/**
 * The file a path inside an episode opens on in the room (jgwill/Miadi#713).
 *
 * A file opens on itself. A folder opens on the file that says what it is: a
 * compaction checkpoint on its human abstract, a take on its transcript,
 * anything else on its README. What the room keeps out (captures, ceremonies,
 * an Author's Desk) is named only to a reader who may read it there, the
 * writer the room's own file reader admits (`mayWrite`); to anyone else the
 * address names nothing.
 */

import fs from "node:fs"
import path from "node:path"
import { assertRelativeFile, isOutsideTheRoom, resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "./getManifest"

export function roomFileFor(mayReadOutsideTheRoom: boolean) {
  return (episodeName: string, relativePath: string): string | null => {
    let rel: string
    try {
      rel = assertRelativeFile(relativePath.replace(/\/+$/, ""))
    } catch {
      return null
    }
    if (!mayReadOutsideTheRoom && (isOutsideTheRoom(rel) || isOutsideTheRoom(`${rel}/`))) return null
    let dir: string
    try {
      dir = resolveEpisodeDir(episodeName, { root: chronicleRoot() }).dir
    } catch {
      return null
    }
    const target = path.join(dir, rel)
    let stat: fs.Stats
    try {
      stat = fs.lstatSync(target)
    } catch {
      return null
    }
    if (stat.isSymbolicLink()) return null
    if (stat.isFile()) return rel
    if (!stat.isDirectory()) return null
    const names = fs.readdirSync(target).filter((name) => !name.startsWith(".")).sort()
    const pick =
      names.find((name) => name === "human-abstract.md") ??
      names.find((name) => /^transcription_.*\.txt$/.test(name)) ??
      names.find((name) => name === "README.md")
    return pick ? `${rel}/${pick}` : null
  }
}
