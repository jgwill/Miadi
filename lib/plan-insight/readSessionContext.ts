/**
 * readSessionContext — reads adjacent JSONL hook files for plan-insight context.
 *
 * Graceful fallback: if files are inaccessible (common in serverless / no
 * filesystem mount), returns an empty context without throwing.
 */

import { promises as fs } from "fs"
import { join } from "path"

export interface SessionContext {
  /** Lines from _claude_user_inputs.jsonl, newest last */
  userInputs: string[]
  /** Lines from hooks.jsonl if present */
  hookLines: string[]
  /** Total lines read across all context files */
  totalLines: number
  /** Which files were found and read */
  filesRead: string[]
  /** Files that could not be read (access errors) */
  filesSkipped: string[]
}

const CONTEXT_FILES = [
  "_claude_user_inputs.jsonl",
  "hooks.jsonl",
  "context.jsonl",
]

const MAX_LINES_PER_FILE = 50

/**
 * Attempt to read one JSONL file, returning up to maxLines lines.
 * Returns null if the file does not exist or cannot be read.
 */
async function tryReadJsonl(filePath: string, maxLines: number): Promise<string[] | null> {
  try {
    const content = await fs.readFile(filePath, "utf8")
    const lines = content
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
    return lines.slice(-maxLines)
  } catch {
    return null
  }
}

/**
 * Read session context from `session_folder`.
 * Never throws — all errors produce graceful fallback.
 */
export async function readSessionContext(sessionFolder: string): Promise<SessionContext> {
  const ctx: SessionContext = {
    userInputs: [],
    hookLines: [],
    totalLines: 0,
    filesRead: [],
    filesSkipped: [],
  }

  if (!sessionFolder) return ctx

  for (const fileName of CONTEXT_FILES) {
    const filePath = join(sessionFolder, fileName)
    const lines = await tryReadJsonl(filePath, MAX_LINES_PER_FILE)

    if (lines === null) {
      ctx.filesSkipped.push(fileName)
      continue
    }

    ctx.filesRead.push(fileName)
    ctx.totalLines += lines.length

    if (fileName === "_claude_user_inputs.jsonl") {
      ctx.userInputs = lines
    } else {
      ctx.hookLines.push(...lines)
    }
  }

  return ctx
}
