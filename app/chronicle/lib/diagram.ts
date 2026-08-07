/**
 * Episode state-machine diagram loader (server-only).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. The scalar layer only:
 * `<episode>/diagrams/<name>.smdf.json` in the chronicle vessel — where the
 * file LIVES is the relationship (jgwill/Miadi#593); wheel edges stay
 * ceremonial. Absence is data, never an error.
 */

import fs from "fs"
import path from "path"
import { chronicleRoot } from "./getManifest"

export interface EpisodeDiagram {
  /** Episode folder the diagram was looked up under. */
  episode: string
  /** Diagram name (file stem without .smdf.json). */
  name: string
  found: boolean
  /** Absolute path — present even when found is false (where it WOULD live:
   *  naming a missing diagram is how an episode's first one is created). */
  path: string
  machineName?: string
  counts?: { states: number; events: number; transitions: number }
}

interface SmdfState {
  name?: unknown
  transitions?: unknown[]
  states?: SmdfState[]
}

function countStates(root: SmdfState | undefined): { states: number; transitions: number } {
  let states = 0
  let transitions = 0
  const walk = (s: SmdfState | undefined) => {
    if (!s) return
    if (typeof s.name === "string" && s.name !== "Root") states += 1
    transitions += Array.isArray(s.transitions) ? s.transitions.length : 0
    for (const child of s.states ?? []) walk(child)
  }
  walk(root)
  return { states, transitions }
}

/** Load one diagram's scalar layer. Never throws. */
export function loadEpisodeDiagram(episode: string, name: string): EpisodeDiagram {
  const file = path.join(chronicleRoot(), episode, "diagrams", `${name}.smdf.json`)
  const base: EpisodeDiagram = { episode, name, found: false, path: file }
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf-8"))
    const def = raw?.stateMachine ?? raw?.definition ?? raw
    const { states, transitions } = countStates(def?.state)
    const events = Array.isArray(def?.events)
      ? def.events.reduce(
          (n: number, group: { events?: unknown[] }) =>
            n + (Array.isArray(group?.events) ? group.events.length : 0),
          0,
        )
      : 0
    return {
      ...base,
      found: true,
      machineName: typeof def?.settings?.name === "string" ? def.settings.name : undefined,
      counts: { states, events, transitions },
    }
  } catch {
    // Missing or unreadable: the reference degrades; naming a missing diagram
    // stays legitimate — it is how the first one gets created.
    return base
  }
}

/** Does this episode hold this diagram? (The bare-form fallback's testimony.) */
export function episodeDiagramExists(episode: string, name: string): boolean {
  try {
    return fs.existsSync(
      path.join(chronicleRoot(), episode, "diagrams", `${name}.smdf.json`),
    )
  } catch {
    return false
  }
}
