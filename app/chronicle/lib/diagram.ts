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
  /**
   * What people and agents said on the diagram (smcraft Spec 83): its marks,
   * kept beside it in `<name>.smdf.marks.json`. `waiting` are a person's
   * marks no agent has answered; `questions` are an agent's questions no
   * person has answered. Absent when the diagram has no marks file.
   */
  marks?: { total: number; waiting: number; questions: number }
}

interface StoredMark {
  status?: unknown
  author?: { role?: unknown }
}

/** Count a diagram's marks from its sidecar. Never throws; no sidecar is no marks. */
function readMarkCounts(file: string): EpisodeDiagram["marks"] {
  const sidecar = file.replace(/\.json$/i, ".marks.json")
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf-8"))
    const marks: StoredMark[] = Array.isArray(raw?.marks) ? raw.marks : []
    const open = marks.filter((m) => m?.status === "open")
    return {
      total: marks.length,
      waiting: open.filter((m) => m?.author?.role !== "agent").length,
      questions: open.filter((m) => m?.author?.role === "agent").length,
    }
  } catch {
    return undefined
  }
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
    const marks = readMarkCounts(file)
    return {
      ...base,
      found: true,
      machineName: typeof def?.settings?.name === "string" ? def.settings.name : undefined,
      counts: { states, events, transitions },
      ...(marks ? { marks } : {}),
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
