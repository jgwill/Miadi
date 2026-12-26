/**
 * Root/env/repo resolution for the three identities.
 *
 * Precedence: explicit option (CLI flag) → MIADI_* env → legacy env → default.
 *
 * For the medicine wheel this means `MIADI_CHRONICLE_MW_URL` is read FIRST —
 * it is the wheel variable of record (chronicle commit 1900c1b, 2026-09-04).
 * `MW_API_URL_OVERRIDE` and `MW_API_URL` remain as legacy fallbacks only.
 *
 * Where the episodes are is asked of the universe resolver (`universe.ts`). On a
 * host with one universe that is `MIADI_CHRONICLE_ROOT`, then the default, as
 * before. With several and none named it refuses (jgwill/Miadi#1264).
 */

import { DEFAULT_CHRONICLE_ROOT, UniverseError, hostUniverses, isMiadiChronicle, placeOfSeriesFolder, resolveUniverse, type HostedUniverse } from "./universe.js"

export { DEFAULT_CHRONICLE_ROOT }
export const DEFAULT_INQUIRY_ROOT = "/a/src/IAIP/prototypes/artefacts"
export const DEFAULT_INQUIRY_REPO = "miadisabelle/Etuaptmumk-RSM"
export const DEFAULT_MW_URL = "http://127.0.0.1:8040"

export interface WeaveEnvOptions {
  inquiryRoot?: string
  /** The folder that holds the episodes, named outright. */
  chronicleRoot?: string
  repo?: string
  mwUrl?: string
  /** A universe by name, former name or id (`--universe`). */
  universe?: string
  /** One of its series (`--series`). */
  series?: string
  /** The folder the caller is in. Default: the process's. */
  cwd?: string | null
  /** False when the caller only reads. */
  write?: boolean
}

export interface WeaveEnv {
  inquiryRoot: string
  chronicleRoot: string
  repo: string
  /** Empty outside the Miadi Chronicle: another universe is never sent to the first one's memory. */
  mwUrl: string
  /** The universe `chronicleRoot` belongs to. Null for a folder no universe of this host holds. */
  universe: HostedUniverse | null
  /** The series an episode made there says it belongs to. */
  series: string
}

function firstNonEmpty(...values: (string | undefined)[]): string | undefined {
  for (const value of values) {
    if (value !== undefined && value.trim() !== "") return value
  }
  return undefined
}

/**
 * The wheel variables, in the one order every caller must read them.
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; the other two are legacy.
 */
export const MW_URL_ENV_VARS = [
  "MIADI_CHRONICLE_MW_URL",
  "MW_API_URL_OVERRIDE",
  "MW_API_URL",
] as const

/** The wheel url named by the environment, or `undefined` when none is set. */
export function mwUrlFromEnv(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return firstNonEmpty(...MW_URL_ENV_VARS.map((name) => env[name]))?.trim()
}

/** True when any wheel variable names a wheel — the "is a wheel configured" test. */
export function hasMwUrlEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return mwUrlFromEnv(env) !== undefined
}

/**
 * The one wheel resolver: `MIADI_CHRONICLE_MW_URL` first, then the legacy
 * variables, then `fallback`. Trailing slashes are stripped.
 */
export function resolveMwUrl(
  env: NodeJS.ProcessEnv = process.env,
  fallback: string = DEFAULT_MW_URL,
): string {
  return (mwUrlFromEnv(env) ?? fallback).replace(/\/+$/, "")
}

/** Where the episodes are, and whose. A folder named outright is taken as it is. */
function placeOf(options: WeaveEnvOptions, env: NodeJS.ProcessEnv): Pick<WeaveEnv, "chronicleRoot" | "universe" | "series"> {
  const folder = firstNonEmpty(options.chronicleRoot)
  if (folder === undefined) {
    const { universe, series } = resolveUniverse(options, env)
    return { chronicleRoot: series.folder, universe, series: series.id }
  }
  const place = placeOfSeriesFolder(folder, hostUniverses(env))
  if (firstNonEmpty(options.universe) !== undefined) {
    const named = resolveUniverse(options, env)
    if (place?.series.folder !== named.series.folder) {
      throw new UniverseError("universe_disagreement", `${folder} is not the folder of '${named.series.id}' in the universe '${named.universe.name}'. Nothing was done. Name one or the other.`)
    }
  }
  return { chronicleRoot: folder, universe: place?.universe ?? null, series: firstNonEmpty(options.series) ?? place?.series.id ?? "miadi-chronicle" }
}

export function resolveEnv(
  options: WeaveEnvOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): WeaveEnv {
  const place = placeOf(options, env)
  return {
    inquiryRoot:
      firstNonEmpty(
        options.inquiryRoot,
        env.MIADI_INQUIRY_DIR,
        env.MIADI_INQUIRY_ROOT,
        env.INQUIRY_ROOT,
      ) ??
      DEFAULT_INQUIRY_ROOT,
    repo:
      firstNonEmpty(options.repo, env.MIADI_INQUIRY_GITHUB_REPO, env.MIADI_INQUIRY_REPO) ??
      DEFAULT_INQUIRY_REPO,
    mwUrl: isMiadiChronicle(place) ? (firstNonEmpty(options.mwUrl)?.trim() ?? resolveMwUrl(env)) : "",
    ...place,
  }
}

/**
 * The roots of the Miadi Chronicle, whatever other universes this host has. It
 * is for what serves the Chronicle and nothing else: the site's `/chronicle` and
 * `/research` pages and the connector. A tool a person runs calls `resolveEnv`,
 * which asks them which universe they mean.
 */
export function resolveChronicleEnv(options: Omit<WeaveEnvOptions, "universe" | "series"> = {}, env: NodeJS.ProcessEnv = process.env): WeaveEnv {
  return resolveEnv({ ...options, chronicleRoot: firstNonEmpty(options.chronicleRoot, env.MIADI_CHRONICLE_ROOT) ?? DEFAULT_CHRONICLE_ROOT }, env)
}
