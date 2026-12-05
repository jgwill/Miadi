import { hostname } from "node:os"
import { statSync } from "node:fs"
import { bindingLinePath, readBindingLines } from "@miadi/hooks-interpreter"
import { foldAgentSessions, type AgentSessionFold } from "@/lib/tide-sessions"

/**
 * This host's agent sessions folded from the binding line, for the Sessions tab's routes
 * (jgwill/Miadi#1190). The binding line is read again only when its size or time changes.
 */

let cache: { path: string; size: number; mtime: number; folds: AgentSessionFold[] } | null = null

export function sessionFolds(): AgentSessionFold[] {
  const path = bindingLinePath()
  const st = statSync(path, { throwIfNoEntry: false })
  if (!st) return []
  if (cache && cache.path === path && cache.size === st.size && cache.mtime === st.mtimeMs) return cache.folds
  const all = [...foldAgentSessions(readBindingLines(path), hostname()).values()]
  cache = { path, size: st.size, mtime: st.mtimeMs, folds: all }
  return all
}
