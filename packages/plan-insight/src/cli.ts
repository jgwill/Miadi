import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import * as path from "node:path"

import { readReading } from "./reading"
import type { PerspectiveEpisode } from "./record"
import {
  PerspectiveRegistrationError,
  mwUrlFromEnv,
  registerPerspectiveSession,
  resolvePerspectiveSessionDirectory,
  type RegisterTransport,
} from "./register"

export interface CliStreams {
  stdout: { write(chunk: string): unknown }
  stderr: { write(chunk: string): unknown }
}

export interface RunRegisterCliOptions extends Partial<CliStreams> {
  env?: NodeJS.ProcessEnv
  now?: () => Date
  transport?: RegisterTransport
}

class UsageError extends Error {}

const USAGE = `Usage: plan-insight-register [register] --session <dir|id> [flags]

Flags:
  --session <dir|id>    Perspective session directory or session id
  --episode <path>      Episode relation; repeatable
  --mw-url <url>        Medicine-wheel URL (default: $MIADI_CHRONICLE_MW_URL,
                        then the legacy $MW_API_URL_OVERRIDE / $MW_API_URL)
  --dry-run             Project and print without network traffic
  --with-excerpts       Include bounded user-input excerpts
  --json                Print JSON
  --help                Show this help

The package carries an existing perspective; it never generates prose.
`

interface ParsedArgs {
  session?: string
  episodes: string[]
  mwUrl?: string
  dryRun: boolean
  withExcerpts: boolean
  json: boolean
  help: boolean
}

function parseArgs(argv: string[]): ParsedArgs {
  const args = argv[0] === "register" ? argv.slice(1) : argv
  const parsed: ParsedArgs = {
    episodes: [],
    dryRun: false,
    withExcerpts: false,
    json: false,
    help: false,
  }
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index]
    if (token === "--dry-run") {
      parsed.dryRun = true
      continue
    }
    if (token === "--with-excerpts") {
      parsed.withExcerpts = true
      continue
    }
    if (token === "--json") {
      parsed.json = true
      continue
    }
    if (token === "--help" || token === "-h") {
      parsed.help = true
      continue
    }
    if (token === "--session" || token === "--episode" || token === "--mw-url") {
      const value = args[index + 1]
      if (!value || value.startsWith("--")) {
        throw new UsageError(`${token} requires a value`)
      }
      if (token === "--session") parsed.session = value
      if (token === "--episode") parsed.episodes.push(value)
      if (token === "--mw-url") parsed.mwUrl = value
      index += 1
      continue
    }
    throw new UsageError(`unknown argument '${token}'`)
  }
  return parsed
}

function episodeRelations(paths: string[]): PerspectiveEpisode[] {
  return paths.map((episodePath) => ({ path: episodePath }))
}

export async function runRegisterCli(
  argv: string[],
  options: RunRegisterCliOptions = {},
): Promise<number> {
  const env = options.env ?? process.env
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  try {
    const args = parseArgs(argv)
    if (args.help) {
      stdout.write(USAGE)
      return 0
    }
    if (!args.session) throw new UsageError("--session is required")
    const sessionDir = resolvePerspectiveSessionDirectory(
      args.session,
      env.MIADI_SESSIONDATA_ROOT ?? "/a/src/_sessiondata",
    )
    const episodePaths =
      args.episodes.length > 0
        ? args.episodes
        : env.MIADI_EPISODE_KEY
          ? [env.MIADI_EPISODE_KEY]
          : []
    const mwUrl = args.mwUrl ?? mwUrlFromEnv(env)
    const result = await registerPerspectiveSession(sessionDir, {
      source: {
        system:
          env.MIADI_PERSPECTIVE_GENERATOR_SYSTEM ?? "claude-plan-insights",
        agent: env.MIADI_PERSPECTIVE_AGENT ?? "miette",
        channel: "cli",
      },
      episodes: episodeRelations(episodePaths),
      withExcerpts: args.withExcerpts,
      model: env.MIADI_PERSPECTIVE_MODEL,
      producerSessionId: env.MIADI_PERSPECTIVE_PRODUCER_SESSION_ID,
      dryRun: args.dryRun,
      mwUrl,
      now: options.now,
      transport: options.transport,
    })
    if (args.json || args.dryRun) {
      const markdown = readFileSync(path.join(sessionDir, "plans", "miette_perspective.md"), "utf8")
      const reading = { ...readReading(markdown), of_sha256: createHash("sha256").update(markdown).digest("hex") }
      stdout.write(`${JSON.stringify({ ...result, reading }, null, 2)}\n`)
    } else {
      stdout.write(
        `registered: ${result.record.id}\n  episodes: ${result.record.episodes.length}\n`,
      )
      for (const diagnostic of result.diagnostics) {
        stdout.write(`  note: ${diagnostic}\n`)
      }
    }
    return 0
  } catch (error) {
    if (error instanceof UsageError) {
      stderr.write(`${error.message}\n${USAGE}`)
      return 2
    }
    const message =
      error instanceof Error ? error.message : "unknown registration failure"
    stderr.write(`${message}\n`)
    return error instanceof PerspectiveRegistrationError ? 1 : 1
  }
}
