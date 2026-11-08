/**
 * Exit codes: 0 ok, 1 operational error, 2 usage or resolution error.
 *
 * Kept as a function rather than a script so the CLI is testable without
 * spawning a process — the same split inquiry-weave uses.
 */

import { classifyComposition } from "./classify.js"
import {
  compositionsForEpisode,
  readCompositionLinks,
  studioWeaveStatus,
} from "./linked.js"
import { readComposition } from "./manifest.js"
import { projectEpisodeOverlay, suggestedEpisodeNumber } from "./project.js"
import { resolveCompositionRef, resolveStudio, StudioResolutionError } from "./studio.js"
import { CompositionWeaveError, weaveComposition } from "./weave.js"

export interface CliStreams {
  out: (line: string) => void
  err: (line: string) => void
}

export interface RunCliOptions {
  streams?: CliStreams
  env?: NodeJS.ProcessEnv
}

const USAGE = `musical-composition-to-episode — read studio compositions and weave them into chronicle episodes

A composition is addressed as <agent>/<slug> ("aureon/ava002"), as a bare slug searched
across the shelves, or as a path. Refs resolve under $MIADI_STUDIO_DIR.

  musical-composition-to-episode list      [options]            every composition in the studio, woven or not
  musical-composition-to-episode linked    [--episode <name>]   the compositions an episode records
  musical-composition-to-episode observe   <ref>                read a composition and print its observation
  musical-composition-to-episode classify  <ref>                classify a composition without touching it
  musical-composition-to-episode project   <ref>                the overlay a weave would write
  musical-composition-to-episode weave     <ref> [options]      relate a composition to a chronicle episode

weave options
  --episode <ref>      relate to an existing episode (number, directory name, or path)
  --number <n>         create the episode at this number when it does not exist
  --title <text>       title for a newly created episode
  --issue <owner/repo#n>
  --dry-run            compute everything, write nothing
  --force              weave a composition classified unsafe-or-ambiguous

list options
  --unwoven            only compositions no episode records
  --agent <name>       one shelf only

everywhere
  --studio <dir>           default $MIADI_STUDIO_DIR, then /srv/miadi/episodes/miadi-studio
  --chronicle-root <dir>   default $MIADI_CHRONICLE_ROOT
  --inquiry-root <dir>     default $MIADI_INQUIRY_ROOT
  --json               machine-readable output
`

export async function runCli(argv: string[], options: RunCliOptions = {}): Promise<number> {
  const out = options.streams?.out ?? ((line: string) => console.log(line))
  const err = options.streams?.err ?? ((line: string) => console.error(line))

  const [command, ...rest] = argv
  if (command === undefined || command === "--help" || command === "-h") {
    out(USAGE)
    return command === undefined ? 2 : 0
  }

  const { positional, flags } = parseArgs(rest)
  const dir = positional[0]
  const json = flags.json === true
  const env = options.env ?? process.env
  const studioOptions = { studioRoot: asString(flags.studio) }
  const linkedOptions = {
    ...studioOptions,
    chronicleRoot: asString(flags["chronicle-root"]),
  }

  // `list` and `linked` read the whole studio and the whole chronicle; they take
  // no composition of their own.
  if (command === "list" || command === "linked") {
    try {
      return command === "list"
        ? await runList(flags, linkedOptions, env, out, json)
        : await runLinked(flags, linkedOptions, env, out, json)
    } catch (error) {
      err(`musical-composition-to-episode ${command}: ${(error as Error).message}`)
      return error instanceof StudioResolutionError ? 2 : 1
    }
  }

  if (dir === undefined) {
    err(`musical-composition-to-episode ${command}: a composition reference is required`)
    return 2
  }

  try {
    const ref =
      command === "weave" ? undefined : await resolveCompositionRef(dir, studioOptions, env)

    switch (command) {
      case "observe": {
        const source = await readComposition(ref!.dir)
        if (json) {
          out(JSON.stringify({ ref: ref!.ref, ...source.observation }, null, 2))
        } else {
          out(`${ref!.ref}  [${source.state}]`)
          out(`  artifacts   ${source.observation.artifacts.length}`)
          out(`  relations   ${source.observation.relations.length}`)
          out(`  musical     ${source.observation.musical === undefined ? "none" : "present"}`)
          const suggestion = suggestedEpisodeNumber(source)
          out(`  suggests    ${suggestion === undefined ? "no episode number" : `episode ${suggestion}`}`)
          for (const diagnostic of source.observation.diagnostics) {
            if (diagnostic.level !== "info") out(`  ${diagnostic.level}: ${diagnostic.message}`)
          }
        }
        return 0
      }

      case "classify": {
        const source = await readComposition(ref!.dir)
        const assessment = classifyComposition(source)
        if (json) {
          out(JSON.stringify({ ref: ref!.ref, ...assessment }, null, 2))
        } else {
          out(`${ref!.ref}  ${assessment.classification}`)
          for (const reason of assessment.reasons) out(`  - ${reason}`)
        }
        return assessment.classification === "unsafe-or-ambiguous" ? 1 : 0
      }

      case "project": {
        const source = await readComposition(ref!.dir)
        const assessment = classifyComposition(source)
        const studio = resolveStudio(studioOptions, env)
        out(
          JSON.stringify(
            projectEpisodeOverlay({ source, assessment, studioRoot: studio.studioRoot }),
            null,
            2,
          ),
        )
        return 0
      }

      case "weave": {
        const result = await weaveComposition({
          compositionDir: dir,
          episode: asString(flags.episode),
          number: asNumber(flags.number),
          title: asString(flags.title),
          issue: asString(flags.issue),
          chronicleRoot: asString(flags["chronicle-root"]),
          inquiryRoot: asString(flags["inquiry-root"]),
          studioRoot: asString(flags.studio),
          force: flags.force === true,
          dryRun: flags["dry-run"] === true,
          env: options.env,
        })

        if (json) {
          out(JSON.stringify(result, null, 2))
        } else {
          const prefix = result.dryRun ? "would relate" : "related"
          out(`${prefix} ${result.compositionRef.ref} -> ${result.episode.path}`)
          out(`  classification  ${result.assessment.classification}`)
          if (result.episodeCreated) out(`  episode created at ${result.episode.dir}`)
          if (result.relation?.issue) out(`  issue           ${result.relation.issue}`)
          for (const diagnostic of result.diagnostics) out(`  note: ${diagnostic}`)
        }
        return 0
      }

      default:
        err(`musical-composition-to-episode: unknown command '${command}'`)
        err(USAGE)
        return 2
    }
  } catch (error) {
    err(`musical-composition-to-episode ${command}: ${(error as Error).message}`)
    return error instanceof CompositionWeaveError || error instanceof StudioResolutionError
      ? 2
      : 1
  }
}

/**
 * The studio, with each composition marked woven or not. This is the answer the
 * migration has never had: 65 folders, and until now no way to say which of them
 * an episode already records.
 */
async function runList(
  flags: Record<string, FlagValue>,
  options: { studioRoot?: string; chronicleRoot?: string },
  env: NodeJS.ProcessEnv,
  out: (line: string) => void,
  json: boolean,
): Promise<number> {
  const agent = asString(flags.agent)
  const unwovenOnly = flags.unwoven === true

  let rows = await studioWeaveStatus(options, env)
  if (agent !== undefined) rows = rows.filter((row) => row.composition.agent === agent)
  if (unwovenOnly) rows = rows.filter((row) => !row.woven)

  if (json) {
    out(JSON.stringify(rows, null, 2))
    return 0
  }

  const studio = resolveStudio(options, env)
  out(`studio  ${studio.studioRoot}  (from ${studio.studioRootSource})`)
  const woven = rows.filter((row) => row.woven).length
  out(`        ${rows.length} composition(s), ${woven} woven, ${rows.length - woven} unwoven`)
  out("")
  for (const row of rows) {
    const mark = row.woven ? "woven " : "      "
    const where = row.woven ? `  -> ${row.episodes.join(", ")}` : ""
    out(`  ${mark} ${row.composition.ref}${where}`)
  }
  return 0
}

/**
 * The link read back. Every recorded composition, and whether this host can
 * actually find it — a block naming a phone's internal storage says
 * `unresolvable`, which is the truth and was previously invisible.
 */
async function runLinked(
  flags: Record<string, FlagValue>,
  options: { studioRoot?: string; chronicleRoot?: string },
  env: NodeJS.ProcessEnv,
  out: (line: string) => void,
  json: boolean,
): Promise<number> {
  const episode = asString(flags.episode)
  const links =
    episode === undefined
      ? await readCompositionLinks(options, env)
      : await compositionsForEpisode(episode, options, env)

  if (json) {
    out(JSON.stringify(links, null, 2))
    return 0
  }

  if (links.length === 0) {
    out(episode === undefined ? "no composition links recorded" : `no compositions recorded by ${episode}`)
    return 0
  }

  const unresolvable = links.filter((link) => !link.resolvable).length
  out(`${links.length} composition link(s), ${unresolvable} unresolvable on this host`)
  out("")
  for (const link of links) {
    out(`  ${link.resolvable ? "ok        " : "unresolved"}  ${link.ref}`)
    out(`              episode  ${link.episode}`)
    if (link.classification !== undefined) out(`              class    ${link.classification}`)
    if (!link.resolvable && link.recordedPath !== undefined) {
      out(`              recorded ${link.recordedPath}`)
    }
  }
  return unresolvable > 0 ? 1 : 0
}

type FlagValue = string | boolean

function parseArgs(argv: string[]): {
  positional: string[]
  flags: Record<string, FlagValue>
} {
  const positional: string[] = []
  const flags: Record<string, FlagValue> = {}

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!
    if (!token.startsWith("--")) {
      positional.push(token)
      continue
    }
    const name = token.slice(2)
    const next = argv[index + 1]
    if (next === undefined || next.startsWith("--")) {
      flags[name] = true
    } else {
      flags[name] = next
      index += 1
    }
  }

  return { positional, flags }
}

function asString(value: FlagValue | undefined): string | undefined {
  return typeof value === "string" ? value : undefined
}

function asNumber(value: FlagValue | undefined): number | undefined {
  if (typeof value !== "string") return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isSafeInteger(parsed) ? parsed : undefined
}
