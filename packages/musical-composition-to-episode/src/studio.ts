/**
 * The studio: where the agents keep their compositions.
 *
 * A composition used to be addressed by an absolute path, which is how three
 * episodes came to record
 *
 *   path: /data/data/com.termux/files/home/compositions-nyro/ep097-ceremony-agent-skills
 *
 * as their provenance — the Android device's own filesystem, true on exactly one
 * machine and that machine a phone. The work has since moved: captured on the
 * device, dropped and committed into `<studio>/<agent>/<composition>/`, under the
 * score/take custody law the studio's own `.gitignore` states.
 *
 * So the studio gets a name, the way the chronicle and the inquiry shelf already
 * have one, and a composition gets an address that survives leaving the host that
 * wrote it: `aureon/ava002`.
 *
 * This module resolves and enumerates. It never writes, and it never moves a
 * composition — a composition belongs to whoever recorded it.
 */

import { readdir, stat } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"

export const DEFAULT_STUDIO_ROOT = "/srv/miadi/episodes/miadi-studio"

export class StudioResolutionError extends Error {}

export interface StudioEnvOptions {
  /** Overrides `$MIADI_STUDIO_DIR`. */
  studioRoot?: string
}

export interface StudioEnv {
  studioRoot: string
  /** Where the value came from, so a diagnostic can say it rather than guess. */
  studioRootSource: "option" | "MIADI_STUDIO_DIR" | "default"
}

/**
 * Mirrors `resolveEnv` in @miadi/inquiry-weave: option beats environment beats
 * default, and the default is a literal only at the end of the chain.
 */
export function resolveStudio(
  options: StudioEnvOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): StudioEnv {
  const fromOption = nonEmpty(options.studioRoot)
  if (fromOption !== undefined) {
    return { studioRoot: resolve(fromOption), studioRootSource: "option" }
  }
  const fromEnv = nonEmpty(env.MIADI_STUDIO_DIR)
  if (fromEnv !== undefined) {
    return { studioRoot: resolve(fromEnv), studioRootSource: "MIADI_STUDIO_DIR" }
  }
  return { studioRoot: DEFAULT_STUDIO_ROOT, studioRootSource: "default" }
}

/** A composition's portable address: which agent's shelf, and which folder on it. */
export interface CompositionRef {
  /** `aureon/ava002` — what to write down, what to type. */
  ref: string
  /** `aureon`, or undefined when the folder lives outside any studio. */
  agent?: string
  /** `ava002` — the folder's own name for itself. */
  slug: string
  /** Absolute path on this host. */
  dir: string
  /** True when `dir` lies under the resolved studio root. */
  inStudio: boolean
}

/**
 * Resolve `aureon/ava002`, `ava002`, or an absolute path to one composition.
 *
 * A bare slug is searched across every agent shelf. Two agents holding the same
 * slug is refused by name rather than resolved by order — picking one silently is
 * how a projection ends up recording somebody else's composition.
 */
export async function resolveCompositionRef(
  input: string,
  options: StudioEnvOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<CompositionRef> {
  const studio = resolveStudio(options, env)
  const trimmed = input.trim()

  if (trimmed.length === 0) {
    throw new StudioResolutionError("A composition reference is required.")
  }

  // An absolute path, or anything that looks like one relative to cwd, is taken
  // literally — this is the escape hatch for a composition kept outside a studio.
  if (isAbsolute(trimmed) || trimmed.startsWith(".")) {
    const dir = resolve(trimmed)
    await assertDirectory(dir)
    return describe(dir, studio.studioRoot)
  }

  // `agent/slug` — the canonical form.
  if (trimmed.includes("/")) {
    const dir = resolve(studio.studioRoot, trimmed)
    await assertDirectory(
      dir,
      `No composition at '${trimmed}' under the studio ${studio.studioRoot} ` +
        `(from ${studio.studioRootSource}).`,
    )
    return describe(dir, studio.studioRoot)
  }

  // A bare slug: search the shelves. A path that happens to exist relative to cwd
  // wins first, so `musical-composition-to-episode classify ava002` works from inside a shelf.
  const local = resolve(trimmed)
  if (await isDirectory(local)) return describe(local, studio.studioRoot)

  const matches: string[] = []
  for (const agent of await listAgents(studio.studioRoot)) {
    const candidate = join(/*turbopackIgnore: true*/ studio.studioRoot, agent, trimmed)
    if (await isDirectory(candidate)) matches.push(candidate)
  }

  if (matches.length === 1) return describe(matches[0]!, studio.studioRoot)
  if (matches.length === 0) {
    throw new StudioResolutionError(
      `No composition named '${trimmed}' on any shelf of the studio ${studio.studioRoot} ` +
        `(from ${studio.studioRootSource}).`,
    )
  }
  throw new StudioResolutionError(
    `'${trimmed}' names ${matches.length} compositions: ` +
      matches.map((dir) => `${basename(dirname(dir))}/${basename(dir)}`).join(", ") +
      ". Qualify it with the agent.",
  )
}

/** Every composition on every shelf, in shelf order then folder order. */
export async function listStudio(
  options: StudioEnvOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<CompositionRef[]> {
  const studio = resolveStudio(options, env)
  const refs: CompositionRef[] = []

  for (const agent of await listAgents(studio.studioRoot)) {
    const shelf = join(/*turbopackIgnore: true*/ studio.studioRoot, agent)
    let entries: string[]
    try {
      entries = (await readdir(/*turbopackIgnore: true*/ shelf, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
        .map((entry) => entry.name)
        .sort()
    } catch {
      continue
    }
    for (const slug of entries) refs.push(await describe(join(/*turbopackIgnore: true*/ shelf, slug), studio.studioRoot))
  }

  return refs
}

/**
 * The studio-relative form of an absolute path, or undefined when the path lies
 * outside the studio. Used by the projection so `source_composition` carries an
 * address that resolves on a host other than the one that wrote it.
 */
export function studioRelative(dir: string, studioRoot: string): string | undefined {
  const rel = relative(resolve(studioRoot), resolve(dir))
  if (rel.length === 0 || rel.startsWith("..") || isAbsolute(rel)) return undefined
  return rel.split(sep).join("/")
}

async function listAgents(studioRoot: string): Promise<string[]> {
  try {
    return (await readdir(studioRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }
}

async function describe(dir: string, studioRoot: string): Promise<CompositionRef> {
  const absolute = resolve(dir)
  const rel = studioRelative(absolute, studioRoot)
  const slug = basename(absolute)

  if (rel === undefined) {
    return { ref: absolute, slug, dir: absolute, inStudio: false }
  }

  const segments = rel.split("/")
  return {
    ref: rel,
    agent: segments.length > 1 ? segments[0] : undefined,
    slug,
    dir: absolute,
    inStudio: true,
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

async function assertDirectory(dir: string, message?: string): Promise<void> {
  if (!(await isDirectory(dir))) {
    throw new StudioResolutionError(message ?? `No composition folder at ${dir}.`)
  }
}

function nonEmpty(value: string | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined
}
