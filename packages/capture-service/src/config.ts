/**
 * Service configuration — every deployment choice resolved in one place, so
 * the rest of the service reads a settled record instead of the environment.
 *
 * Two rules are law, not preference:
 *
 * 1. **Port 8768 is refused.** It belongs to the gmtermux pixel prototype and
 *    dies with it (capture-service.spec.md §7). This service defaults to 8770
 *    and will not bind the old port even when asked.
 * 2. **The inbox is a home, not an error bin.** Takes with no belonging live
 *    under `$MIADI_CAPTURE_INBOX` (default: `$MIADI_CHRONICLE_ROOT/capture-inbox`,
 *    falling back to `~/.miadi/capture-inbox` when no chronicle root is named).
 *    An inbox take is a complete resident awaiting the human's later choice.
 */

import { homedir, hostname } from "node:os"
import path from "node:path"
import { localIp } from "@miadi/node-service-kit"

export const DEFAULT_PORT = 8770
/** The pixel prototype's port. Never bound by this service. */
export const FORBIDDEN_PORT = 8768
export const DEFAULT_MW_API_URL = "http://127.0.0.1:8040"
export const DEFAULT_EXTENSION = "m4a"
/** The ancestor transcribed French originals; the default carries that practice. */
export const DEFAULT_LANGUAGE = "fr"

export const PORT_ENV = "MIADI_CAPTURE_PORT"
export const HOST_ENV = "MIADI_CAPTURE_HOST"
export const INBOX_ENV = "MIADI_CAPTURE_INBOX"
export const CHRONICLE_ROOT_ENV = "MIADI_CHRONICLE_ROOT"
export const CHRONICLE_MW_URL_ENV = "MIADI_CHRONICLE_MW_URL"
export const MW_API_URL_OVERRIDE_ENV = "MW_API_URL_OVERRIDE"
export const MW_API_URL_ENV = "MW_API_URL"
export const DEVICE_ENV = "MIADI_CAPTURE_DEVICE"
export const DRIVER_ENV = "MIADI_CAPTURE_DRIVER"
export const PUBLIC_URL_ENV = "MIADI_CAPTURE_PUBLIC_URL"
export const LANGUAGE_ENV = "MIADI_CAPTURE_LANGUAGE"

/**
 * The wheel variables, in the one order every caller reads them.
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL_OVERRIDE` and
 * `MW_API_URL` are legacy fallbacks, read only when it is unset.
 */
export const MW_URL_ENV_VARS = Object.freeze([
  CHRONICLE_MW_URL_ENV,
  MW_API_URL_OVERRIDE_ENV,
  MW_API_URL_ENV,
] as const)

/** The wheel url named by the environment, or `undefined` when none is set. */
export function mwUrlFromEnv(env: NodeJS.ProcessEnv): string | undefined {
  for (const name of MW_URL_ENV_VARS) {
    const value = env[name]
    if (typeof value === "string" && value.trim() !== "") return value.trim()
  }
  return undefined
}

export const DRIVER_NAMES = Object.freeze(["file-import", "termux"] as const)
export type DriverName = (typeof DRIVER_NAMES)[number]

/** Binding the pixel prototype's port, which dies with the prototype. */
export class ForbiddenPortError extends Error {
  constructor() {
    super(
      `Port ${FORBIDDEN_PORT} belongs to the gmtermux pixel prototype and dies ` +
        `with it. The capture service defaults to ${DEFAULT_PORT}.`,
    )
    this.name = "ForbiddenPortError"
  }
}

export interface CaptureServiceConfig {
  port: number
  host: string
  /** The take library and the inbox — one directory, per the belonging algebra. */
  takesDir: string
  /** Where registration POSTs go: `{mwApiUrl}/api/captures`. */
  mwApiUrl: string
  /** The device identity written into provenance, as it names itself. */
  device: string
  driver: DriverName
  /** Base of the `uri` a registration carries — where playback reaches this service. */
  publicBaseUrl: string
  /** Take extension for microphone captures, without the dot. */
  extension: string
  /** Original language sent on transcription calls, e.g. `fr`. */
  language: string
  /**
   * Where episode vessels live, for the assign verb. Absent means this
   * deployment cannot bind a take to an episode — a recorder with no
   * chronicle in reach is a legitimate deployment, not a misconfiguration.
   */
  chronicleRoot?: string
}

export interface ConfigOverrides extends Partial<CaptureServiceConfig> {}

/** The chronicle root this deployment can bind takes into, if any. */
export function resolveChronicleRoot(
  env: NodeJS.ProcessEnv,
  overrides: ConfigOverrides = {},
): string | undefined {
  if (overrides.chronicleRoot !== undefined) return overrides.chronicleRoot
  const value = env[CHRONICLE_ROOT_ENV]
  return value !== undefined && value.length > 0 ? value : undefined
}

function resolvePort(env: NodeJS.ProcessEnv, overrides: ConfigOverrides): number {
  const raw = overrides.port ?? (env[PORT_ENV] ? Number(env[PORT_ENV]) : undefined)
  const port = raw === undefined || Number.isNaN(raw) ? DEFAULT_PORT : raw
  if (port === FORBIDDEN_PORT) throw new ForbiddenPortError()
  return port
}

function resolveTakesDir(env: NodeJS.ProcessEnv, overrides: ConfigOverrides): string {
  if (overrides.takesDir) return overrides.takesDir
  const inbox = env[INBOX_ENV]
  if (inbox && inbox.length > 0) return inbox
  const chronicleRoot = env[CHRONICLE_ROOT_ENV]
  if (chronicleRoot && chronicleRoot.length > 0) {
    return path.join(chronicleRoot, "capture-inbox")
  }
  return path.join(homedir(), ".miadi", "capture-inbox")
}

function resolveDriver(env: NodeJS.ProcessEnv, overrides: ConfigOverrides): DriverName {
  const raw = overrides.driver ?? env[DRIVER_ENV]
  if (raw === undefined || raw === "") return "file-import"
  if ((DRIVER_NAMES as readonly string[]).includes(raw)) return raw as DriverName
  throw new Error(
    `Unknown capture driver ${JSON.stringify(raw)} — choose one of: ${DRIVER_NAMES.join(", ")}`,
  )
}

/**
 * Resolve the full configuration from an environment plus explicit overrides.
 * Overrides win; the environment fills in; defaults close the rest. Throws
 * only for the two states that must never boot: the forbidden port and an
 * unknown driver name.
 */
export function resolveConfig(
  env: NodeJS.ProcessEnv = process.env,
  overrides: ConfigOverrides = {},
): CaptureServiceConfig {
  const port = resolvePort(env, overrides)
  return {
    port,
    host: overrides.host ?? env[HOST_ENV] ?? "0.0.0.0",
    takesDir: resolveTakesDir(env, overrides),
    mwApiUrl: (overrides.mwApiUrl ?? mwUrlFromEnv(env) ?? DEFAULT_MW_API_URL).replace(
      /\/+$/,
      "",
    ),
    device: overrides.device ?? env[DEVICE_ENV] ?? hostname(),
    driver: resolveDriver(env, overrides),
    publicBaseUrl: (
      overrides.publicBaseUrl ??
      env[PUBLIC_URL_ENV] ??
      `http://${localIp()}:${port}`
    ).replace(/\/+$/, ""),
    extension: overrides.extension ?? DEFAULT_EXTENSION,
    language: overrides.language ?? env[LANGUAGE_ENV] ?? DEFAULT_LANGUAGE,
    ...(() => {
      const chronicleRoot = resolveChronicleRoot(env, overrides)
      return chronicleRoot === undefined ? {} : { chronicleRoot }
    })(),
  }
}
