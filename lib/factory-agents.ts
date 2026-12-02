/**
 * The factory's agents, as one list (jgwill/Miadi#817): who they are, their glyph,
 * their capabilities, and whether a companion seat opens for them.
 *
 * Three sources, merged:
 *   ~/.agents/agents/*.json  each agent's own definition, `{ "<key>": { description, prompt, tools, model } }`;
 *                            the description opens with the glyph and the name: "🧠 Mia — the Recursive DevOps Architect. …"
 *                            (`MIADI_AGENTS_DIR` names another folder)
 *   data/GlyphMap.json       `agents` keyed by glyph: name, role, domain, resonance
 *   data/personas.json       `personas[]`: agentId and capabilities
 *
 * An agent's own file wins for its glyph, name and role. A GlyphMap entry joins it by
 * glyph, else by name; an entry no agent file claims is an agent of its own, with no
 * description. A persona gives capabilities to the agent whose name it carries. Seat
 * holders come first, then everyone by name. An agent's `prompt` never leaves this module.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export interface FactoryAgent {
  key: string
  name: string
  glyph: string
  role: string | null
  description: string | null
  seat: boolean
  capabilities: string[]
}

export interface AgentSources {
  /** File name → its parsed JSON, from the agents folder. */
  agentFiles: Record<string, unknown>
  glyphMap: unknown
  personas: unknown
  /** Keys a companion seat opens for (`COMPANION_SEATS`). */
  seats: readonly string[]
}

/** The glyph, name and role an agent's description opens with, or null when it does not. */
export function parseAgentDescription(description: string): { glyph: string; name: string; role: string | null } | null {
  const m = /^(\S+)\s+(.+?)\s+—\s+([\s\S]*)$/u.exec(description.trim())
  if (!m) return null
  const [, glyph, name, rest] = m
  // A glyph holds no letter or digit; "Mia — …" without one is not this shape.
  if (/[\p{L}\p{N}]/u.test(glyph!)) return null
  const epithet = /^(?:the\s+)?([\s\S]+?)\.(?:\s|$)/u.exec(rest!)
  return { glyph: glyph!, name: name!.trim(), role: epithet ? epithet[1]!.trim() : null }
}

const lower = (s: string) => s.toLowerCase()
const keyOf = (name: string) => lower(name).replace(/[^a-z0-9]+/g, "")

/** One list of agents from the three sources. Pure: tests and the route call it the same way. */
export function mergeAgents(sources: AgentSources): FactoryAgent[] {
  const agents: FactoryAgent[] = []

  for (const file of Object.keys(sources.agentFiles).sort()) {
    const body = sources.agentFiles[file]
    if (!body || typeof body !== "object" || Array.isArray(body)) continue
    for (const [key, def] of Object.entries(body as Record<string, unknown>)) {
      const description = typeof (def as { description?: unknown })?.description === "string" ? (def as { description: string }).description : ""
      const parsed = parseAgentDescription(description)
      if (!parsed) continue
      agents.push({ key, name: parsed.name, glyph: parsed.glyph, role: parsed.role, description, seat: false, capabilities: [] })
    }
  }

  const map = (sources.glyphMap as { agents?: unknown } | null)?.agents
  if (map && typeof map === "object") {
    for (const [glyph, entry] of Object.entries(map as Record<string, { name?: unknown; role?: unknown }>)) {
      const name = typeof entry?.name === "string" ? entry.name : ""
      if (!name) continue
      const claimed = agents.find((a) => a.glyph === glyph) ?? agents.find((a) => lower(a.name) === lower(name))
      if (claimed) {
        if (!claimed.role && typeof entry.role === "string") claimed.role = entry.role
        continue
      }
      agents.push({ key: keyOf(name), name, glyph, role: typeof entry.role === "string" ? entry.role : null, description: null, seat: false, capabilities: [] })
    }
  }

  const personas = (sources.personas as { personas?: unknown } | null)?.personas
  if (Array.isArray(personas)) {
    for (const p of personas as { agentId?: unknown; capabilities?: unknown }[]) {
      if (typeof p?.agentId !== "string" || !Array.isArray(p.capabilities)) continue
      const agent = agents.find((a) => lower(a.name) === lower(p.agentId as string) || a.key === lower(p.agentId as string))
      if (!agent) continue
      for (const c of p.capabilities) if (typeof c === "string" && !agent.capabilities.includes(c)) agent.capabilities.push(c)
    }
  }

  const seats = new Set(sources.seats)
  for (const a of agents) a.seat = seats.has(a.key)
  return agents.sort((a, b) => Number(b.seat) - Number(a.seat) || a.name.localeCompare(b.name))
}

export function agentsDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_AGENTS_DIR?.trim() || path.join(os.homedir(), ".agents", "agents")
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"))
  } catch {
    return null
  }
}

/** Read the three sources from disk and merge them. `sources` lists the files that were read, home as `~`. */
export function loadAgents(
  seats: readonly string[],
  { env = process.env, dataDir = path.join(process.cwd(), "data") }: { env?: NodeJS.ProcessEnv; dataDir?: string } = {},
): { agents: FactoryAgent[]; sources: string[] } {
  const read: string[] = []
  const agentFiles: Record<string, unknown> = {}
  const dir = agentsDir(env)
  let names: string[] = []
  try {
    names = fs.readdirSync(/*turbopackIgnore: true*/ dir).filter((n) => n.endsWith(".json")).sort()
  } catch {
    // No agents folder on this host: the data folder still answers.
  }
  for (const n of names) {
    const body = readJson(path.join(dir, n))
    if (body !== null) {
      agentFiles[n] = body
      read.push(path.join(dir, n))
    }
  }
  const glyphFile = path.join(dataDir, "GlyphMap.json")
  const personasFile = path.join(dataDir, "personas.json")
  const glyphMap = readJson(glyphFile)
  const personas = readJson(personasFile)
  if (glyphMap !== null) read.push(glyphFile)
  if (personas !== null) read.push(personasFile)
  return { agents: mergeAgents({ agentFiles, glyphMap, personas, seats }), sources: read.map(shortPath) }
}

/** A path as a reader may see it: the home folder as `~`, the app's folder left out. The route is public. */
function shortPath(p: string): string {
  const home = os.homedir()
  const cwd = process.cwd()
  if (p.startsWith(`${cwd}/`)) return p.slice(cwd.length + 1)
  if (p === home || p.startsWith(`${home}/`)) return `~${p.slice(home.length)}`
  return p
}
