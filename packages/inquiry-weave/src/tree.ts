/**
 * Deterministic tree hashing for sync freshness.
 *
 * tree_sha256 = sha256 over the sorted `relpath:filehash:size` manifest —
 * robust to mtime drift across filesystems, unlike timestamp comparison.
 */

import { createHash } from "node:crypto"
import { readFile, readdir, readlink } from "node:fs/promises"
import { join } from "node:path"

export interface TreeFileEntry {
  path: string
  sha256: string
  size: number
}

export interface TreeManifest {
  tree_sha256: string
  file_count: number
  bytes_total: number
  files: TreeFileEntry[]
}

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex")
}

async function walk(dir: string, prefix: string, files: TreeFileEntry[]): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const relPath = prefix === "" ? entry.name : `${prefix}/${entry.name}`
    const absPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      await walk(absPath, relPath, files)
    } else if (entry.isSymbolicLink()) {
      const target = await readlink(absPath)
      const content = `symlink:${target}`
      files.push({ path: relPath, sha256: sha256(content), size: content.length })
    } else if (entry.isFile()) {
      const content = await readFile(absPath)
      files.push({ path: relPath, sha256: sha256(content), size: content.length })
    }
  }
}

export async function hashTree(dir: string): Promise<TreeManifest> {
  const files: TreeFileEntry[] = []
  await walk(dir, "", files)
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const manifest = files.map((file) => `${file.path}:${file.sha256}:${file.size}`).join("\n")
  return {
    tree_sha256: sha256(manifest),
    file_count: files.length,
    bytes_total: files.reduce((total, file) => total + file.size, 0),
    files,
  }
}
