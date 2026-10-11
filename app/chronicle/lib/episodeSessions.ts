/**
 * The sessions that worked in an episode, read from the binding line T1
 * keeps on this host and projected with the schema's pure observation
 * (jgwill/Miadi#769, A5). Server-only. For a viewer who may edit: a session's
 * name and pane are the operator's, not the public's.
 *
 * The file is `${MIADI_SESSION_DIR | CONDUCTOR_SESSION_ROOT | /src/_sessiondata}/data/terminal_bindings.jsonl`.
 * A missing or unreadable file answers an empty list and says so.
 */

import { readFile } from "node:fs/promises"
import path from "node:path"
import { observeEpisodeSessions, parseBindingLines, type EpisodeSessionObservation } from "@miadi/episodic-memory-schema"

export function bindingLinePath(env: NodeJS.ProcessEnv = process.env): string {
  const root = env.MIADI_SESSION_DIR?.trim() || env.CONDUCTOR_SESSION_ROOT?.trim() || "/src/_sessiondata"
  return path.join(root, "data", "terminal_bindings.jsonl")
}

export interface EpisodeSessionsView {
  sessions: EpisodeSessionObservation[]
  read_from: string
  read_at: string
  /** Set when the line could not be read; the list is then empty. */
  error?: string
}

export async function readEpisodeSessions(episodeFolder: string, env: NodeJS.ProcessEnv = process.env): Promise<EpisodeSessionsView> {
  const file = bindingLinePath(env)
  const read_at = new Date().toISOString()
  try {
    const text = await readFile(file, "utf8")
    return { sessions: observeEpisodeSessions(parseBindingLines(text), episodeFolder), read_from: file, read_at }
  } catch (error) {
    return { sessions: [], read_from: file, read_at, error: error instanceof Error ? error.message : String(error) }
  }
}
