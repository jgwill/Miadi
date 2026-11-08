import * as fs from "node:fs"
import * as path from "node:path"

import {
  discoverPlanPerspectives,
  type PlanPerspectiveRecord,
  type PlanReviewSource,
} from "@miadi/hooks-core"

import {
  normalizePerspectiveEpisodes,
  projectPerspectiveRecord,
  type PerspectiveEpisode,
  type PerspectiveRecord,
} from "./record"

/**
 * The wheel variables, in the one order every caller reads them.
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL_OVERRIDE` and
 * `MW_API_URL` are legacy fallbacks, read only when it is unset.
 */
export const MW_URL_ENV_VARS = Object.freeze([
  "MIADI_CHRONICLE_MW_URL",
  "MW_API_URL_OVERRIDE",
  "MW_API_URL",
] as const)

/** The wheel url named by the environment, or `undefined` when none is set. */
export function mwUrlFromEnv(env: NodeJS.ProcessEnv): string | undefined {
  for (const name of MW_URL_ENV_VARS) {
    const value = env[name]
    if (typeof value === "string" && value.trim() !== "") return value.trim()
  }
  return undefined
}

export type RegisterTransport = (
  record: PerspectiveRecord,
) => Promise<PerspectiveRecord | void>

export interface RegisterOptions {
  dryRun?: boolean
  now?: () => Date
  transport?: RegisterTransport
  mwUrl?: string
}

export interface RegisterSessionOptions extends RegisterOptions {
  source: PlanReviewSource
  episodes?: PerspectiveEpisode[]
  withExcerpts?: boolean
  model?: string
  producerSessionId?: string
}

export interface RegisterResult {
  mwUrl?: string
  dryRun: boolean
  record: PerspectiveRecord
  registered: boolean
  diagnostics: string[]
}

export class PerspectiveRegistrationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PerspectiveRegistrationError"
  }
}

export function httpTransport(mwUrl: string): RegisterTransport {
  const endpoint = `${mwUrl.replace(/\/+$/, "")}/api/plan-perspectives`
  return async (record) => {
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(record),
      })
    } catch (error) {
      throw new PerspectiveRegistrationError(
        `medicine-wheel unreachable at ${endpoint}: ${(error as Error).message} - perspective files remain authoritative, nothing was changed`,
      )
    }
    if (!response.ok) {
      throw new PerspectiveRegistrationError(
        `medicine-wheel rejected ${record.id}: HTTP ${response.status} - perspective files remain authoritative, nothing was changed`,
      )
    }
    const contentType = response.headers.get("content-type") ?? ""
    if (!contentType.includes("application/json")) return
    const payload = (await response.json()) as unknown
    if (
      payload &&
      typeof payload === "object" &&
      "record" in payload &&
      (payload as { record?: unknown }).record
    ) {
      return (payload as { record: PerspectiveRecord }).record
    }
  }
}

export function mergePerspectiveRecords(
  existing: PerspectiveRecord,
  incoming: PerspectiveRecord,
  updatedAt = incoming.source.updated_at,
): PerspectiveRecord {
  if (existing.id !== incoming.id) {
    throw new PerspectiveRegistrationError(
      `cannot merge perspective records with different ids: ${existing.id} and ${incoming.id}`,
    )
  }
  return {
    ...incoming,
    episodes: normalizePerspectiveEpisodes([
      ...existing.episodes,
      ...incoming.episodes,
    ]),
    source: {
      ...incoming.source,
      registered_at: existing.source.registered_at,
      updated_at: updatedAt,
    },
  }
}

export async function registerPerspectiveRecord(
  record: PerspectiveRecord,
  options: RegisterOptions = {},
): Promise<RegisterResult> {
  const dryRun = options.dryRun === true
  if (dryRun) {
    return {
      mwUrl: options.mwUrl,
      dryRun: true,
      record,
      registered: false,
      diagnostics: [],
    }
  }

  const transport =
    options.transport ??
    (options.mwUrl ? httpTransport(options.mwUrl) : undefined)
  if (!transport) {
    throw new PerspectiveRegistrationError(
      "MIADI_CHRONICLE_MW_URL is required unless --dry-run is used",
    )
  }
  const registeredRecord = await transport(record)
  return {
    mwUrl: options.mwUrl,
    dryRun: false,
    record: registeredRecord ?? record,
    registered: true,
    diagnostics: [],
  }
}

export function resolvePerspectiveSessionDirectory(
  session: string,
  sessiondataRoot = "/a/src/_sessiondata",
): string {
  const directPath = path.resolve(session)
  if (fs.existsSync(directPath)) return fs.realpathSync(directPath)
  const rootedPath = path.join(sessiondataRoot, session)
  if (fs.existsSync(rootedPath)) return fs.realpathSync(rootedPath)
  throw new PerspectiveRegistrationError(
    `perspective session '${session}' was not found as a directory or under ${sessiondataRoot}`,
  )
}

function discoverSession(sessionDir: string): PlanPerspectiveRecord {
  const records = discoverPlanPerspectives(path.dirname(sessionDir))
  const discovered = records.find(
    (record) => path.resolve(record.session_dir) === path.resolve(sessionDir),
  )
  if (!discovered) {
    throw new PerspectiveRegistrationError(
      `session ${sessionDir} has no plans/miette_perspective.md to register`,
    )
  }
  return discovered
}

export async function registerPerspectiveSession(
  sessionDir: string,
  options: RegisterSessionOptions,
): Promise<RegisterResult> {
  const projection = projectPerspectiveRecord(discoverSession(sessionDir), {
    source: options.source,
    episodes: options.episodes,
    withExcerpts: options.withExcerpts,
    model: options.model,
    producerSessionId: options.producerSessionId,
    now: options.now,
  })
  const result = await registerPerspectiveRecord(projection.record, options)
  return {
    ...result,
    diagnostics: [...projection.diagnostics, ...result.diagnostics],
  }
}
