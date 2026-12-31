/**
 * Whose prompt folder is it (jgwill/Miadi#1206).
 *
 * A folder is named after a person or an agent, and a name can be changed or chosen by anyone. So a
 * folder is held by an id: the first time its owner comes, the factory writes who holds it, and
 * after that nobody else enters it, whatever name they go by. A folder nobody holds yet is given
 * only while one being on the wheel bears its name.
 *
 * `folders.jsonl` is only ever added to, and the first line about a folder is the one that counts, so
 * two processes that write at once agree. Server only.
 */

import { appendFile, mkdir, readFile } from "node:fs/promises"
import { dirname } from "node:path"

export interface FolderWant {
  /** `guillaume/`, or `guillaume/iggy/` for an agent. */
  folder: string
  id: string
  name: string
}

export interface FolderRefusal {
  ok: false
  status: number
  reason: string
}

const heldAt = new Map<string, Map<string, string>>()

async function readHolders(path: string): Promise<Map<string, string>> {
  let text = ""
  try {
    text = await readFile(path, "utf8")
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err
  }
  const out = new Map<string, string>()
  for (const [i, line] of text.split("\n").entries()) {
    if (!line.trim()) continue
    let row: { folder?: unknown; id?: unknown }
    try {
      row = JSON.parse(line)
    } catch {
      throw new Error(`line ${i + 1} of the folder ledger is not JSON`)
    }
    if (typeof row.folder === "string" && typeof row.id === "string" && !out.has(row.folder)) out.set(row.folder, row.id)
  }
  return out
}

/**
 * Null when every folder is this caller's to enter, else why not. `sameName` answers the ids of
 * everyone else on the wheel whose folder would have the same name.
 */
export async function enterFolders(path: string, wants: readonly FolderWant[], sameName: (want: FolderWant) => Promise<string[]>): Promise<FolderRefusal | null> {
  for (const want of wants) {
    let holder = heldAt.get(path)?.get(want.folder)
    if (holder === undefined) {
      heldAt.set(path, await readHolders(path))
      holder = heldAt.get(path)!.get(want.folder)
    }
    if (holder === undefined) {
      if ((await sameName(want)).some((id) => id !== want.id)) return { ok: false, status: 409, reason: `more than one on the wheel bears the name of the prompt folder ${want.folder}: a person says whose it is before anyone enters it` }
      await mkdir(dirname(path), { recursive: true })
      await appendFile(path, `${JSON.stringify({ folder: want.folder, id: want.id, name: want.name, at: new Date().toISOString() })}\n`, { mode: 0o660 })
      heldAt.set(path, await readHolders(path))
      holder = heldAt.get(path)!.get(want.folder)
    }
    if (holder !== want.id) return { ok: false, status: 403, reason: `the prompt folder ${want.folder} is held by someone else, who had it first: having the same name does not open it` }
  }
  return null
}
