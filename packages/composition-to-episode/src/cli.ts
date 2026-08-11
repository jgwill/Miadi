/**
 * Exit codes: 0 ok, 1 operational error, 2 usage or resolution error.
 *
 * Kept as a function rather than a script so the CLI is testable without
 * spawning a process — the same split inquiry-weave uses.
 */

import { classifyComposition } from "./classify.js"
import { readComposition } from "./manifest.js"
import { projectEpisodeOverlay, suggestedEpisodeNumber } from "./project.js"
import { CompositionWeaveError, weaveComposition } from "./weave.js"

export interface CliStreams {
  out: (line: string) => void
  err: (line: string) => void
}

export interface RunCliOptions {
  streams?: CliStreams
  env?: NodeJS.ProcessEnv
}

const USAGE = `composition-to-episode — read legacy gmtermux compositions and weave them into chronicle episodes

  composition-to-episode observe  <dir>                 read a composition and print its observation
  composition-to-episode classify <dir>                 classify a composition without touching it
  composition-to-episode weave    <dir> [options]       relate a composition to a chronicle episode

weave options
  --episode <ref>      relate to an existing episode (number, directory name, or path)
  --number <n>         create the episode at this number when it does not exist
  --title <text>       title for a newly created episode
  --issue <owner/repo#n>
  --chronicle-root <dir>   default $MIADI_CHRONICLE_ROOT
  --inquiry-root <dir>     default $MIADI_INQUIRY_ROOT
  --dry-run            compute everything, write nothing
  --force              weave a composition classified unsafe-or-ambiguous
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

  if (dir === undefined) {
    err(`composition-to-episode ${command}: a composition directory is required`)
    return 2
  }

  try {
    switch (command) {
      case "observe": {
        const source = await readComposition(dir)
        if (json) {
          out(JSON.stringify(source.observation, null, 2))
        } else {
          out(`${source.slug}  [${source.state}]`)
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
        const source = await readComposition(dir)
        const assessment = classifyComposition(source)
        if (json) {
          out(JSON.stringify(assessment, null, 2))
        } else {
          out(`${assessment.slug}  ${assessment.classification}`)
          for (const reason of assessment.reasons) out(`  - ${reason}`)
        }
        return assessment.classification === "unsafe-or-ambiguous" ? 1 : 0
      }

      case "project": {
        const source = await readComposition(dir)
        const assessment = classifyComposition(source)
        out(JSON.stringify(projectEpisodeOverlay({ source, assessment }), null, 2))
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
          force: flags.force === true,
          dryRun: flags["dry-run"] === true,
          env: options.env,
        })

        if (json) {
          out(JSON.stringify(result, null, 2))
        } else {
          const prefix = result.dryRun ? "would relate" : "related"
          out(`${prefix} ${result.composition.slug} -> ${result.episode.path}`)
          out(`  classification  ${result.assessment.classification}`)
          if (result.episodeCreated) out(`  episode created at ${result.episode.dir}`)
          if (result.relation?.issue) out(`  issue           ${result.relation.issue}`)
          for (const diagnostic of result.diagnostics) out(`  note: ${diagnostic}`)
        }
        return 0
      }

      default:
        err(`composition-to-episode: unknown command '${command}'`)
        err(USAGE)
        return 2
    }
  } catch (error) {
    err(`composition-to-episode ${command}: ${(error as Error).message}`)
    return error instanceof CompositionWeaveError ? 2 : 1
  }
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
