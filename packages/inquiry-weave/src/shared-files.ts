/**
 * Files on the inquiry shelf and in the chronicle are read and written by every account of the group
 * their folder belongs to. The process that writes them can run with a closed umask, and a copy keeps the
 * mode of its source, so what is kept there is opened to its group explicitly, whatever wrote it
 * (jgwill/Miadi#1275).
 */

import { chmod, lstat, readdir } from "node:fs/promises"
import { dirname, join, relative } from "node:path"

/** The mode with the group reading, writing and entering as the owner does. What others may do is unchanged. */
function groupMode(mode: number, directory: boolean): number {
  if (directory) return mode | 0o2070
  return mode | 0o060 | ((mode & 0o100) >> 3)
}

async function openOne(path: string): Promise<"directory" | "file" | null> {
  const info = await lstat(path).catch(() => null)
  if (!info || !(info.isDirectory() || info.isFile())) return null
  const mode = info.mode & 0o7777
  const wanted = groupMode(mode, info.isDirectory())
  // Another account's file is that account's to open. One this account cannot read is reported by the git add that follows.
  if (wanted !== mode) await chmod(path, wanted).catch(() => undefined)
  return info.isDirectory() ? "directory" : "file"
}

/** Opens `path` and everything in it to the group it belongs to. Links are not followed. */
export async function openToGroup(path: string): Promise<void> {
  if ((await openOne(path)) !== "directory") return
  for (const name of await readdir(path).catch(() => [] as string[])) {
    if (name !== ".git") await openToGroup(join(path, name))
  }
}

/** Opens `path` as `openToGroup` does, and the folders between `root` and it, so the group can reach it. */
export async function openToGroupWithin(root: string, path: string): Promise<void> {
  const target = join(root, path)
  for (let dir = dirname(target); relative(root, dir) && !relative(root, dir).startsWith(".."); dir = dirname(dir)) await openOne(dir)
  await openToGroup(target)
}
