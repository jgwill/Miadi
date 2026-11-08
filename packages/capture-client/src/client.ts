/**
 * A dependency-free fetch client over the capture envelope.
 *
 * Layering, same shape as the voice stack:
 *
 *     @miadi/capture           capability, in-process, owns the device
 *       ▲
 *     capture service          gmtermux Pixel Recorder today; hub routes later
 *       ▲
 *     @miadi/capture-client    THIS — envelope + fetch, browser-safe
 *       ▲
 *     UI panels, MCP tools, scripts
 *
 * The client never learns which dialect it is speaking beyond the route table;
 * every answer is normalized into the same shapes (`envelope.ts`), and every
 * malformed entry is dropped and counted rather than passed along.
 *
 * There is no default service. Both the base URL and the dialect are explicit
 * constructor choices — the pixel dialect is one dialect among two, not the
 * silent assumption it used to be.
 */

import {
  CANONICAL_ROUTES,
  normalizeControl,
  normalizeRegister,
  normalizeStart,
  normalizeStatus,
  normalizeStop,
  normalizeTakeList,
  routesFor,
} from "./envelope.js"
import type {
  CaptureDialect,
  CaptureRegistration,
  CaptureRoutes,
  ControlResult,
  RecorderWireStatus,
  RegisterWireResult,
  StartWireResult,
  StopWireResult,
  TakeListResult,
} from "./envelope.js"

/** Environment override for the base URL, read only where an environment exists. */
export const CAPTURE_URL_ENV = "MIADI_CAPTURE_URL"

/** The pre-rename environment name, still honored. */
export const LEGACY_CAPTURE_URL_ENV = "MIADI_RECORDER_URL"

/**
 * Where register() POSTs a capture record, unless configured otherwise.
 * Configurable so a service-side route rename can land separately.
 */
export const DEFAULT_REGISTER_ROUTE = "/api/captures"

function envCaptureUrl(): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined
  const value =
    process.env[CAPTURE_URL_ENV] ?? process.env[LEGACY_CAPTURE_URL_ENV]
  return value && value.length > 0 ? value : undefined
}

export interface CaptureClientOptions {
  /**
   * Service origin. Required — pass it, or set $MIADI_CAPTURE_URL
   * (legacy: $MIADI_RECORDER_URL). There is no default capture service.
   */
  baseUrl?: string
  /**
   * `pixel` (the gmtermux device service) or `canonical` (hub routes).
   * Required — a dialect is a choice, never a default.
   */
  dialect: CaptureDialect
  /** Route register() POSTs to. Default: `/api/captures`. */
  registerRoute?: string
  /** Injectable fetch, for tests and exotic runtimes. Default: global fetch. */
  fetchImpl?: typeof fetch
  /** Per-request timeout. Default 10s — a recorder answers fast or not at all. */
  timeoutMs?: number
}

export class CaptureApiClient {
  readonly baseUrl: string
  readonly dialect: CaptureDialect
  readonly registerRoute: string
  private readonly routes: CaptureRoutes
  private readonly fetchImpl: typeof fetch
  private readonly timeoutMs: number

  constructor(options: CaptureClientOptions) {
    const baseUrl = options?.baseUrl ?? envCaptureUrl()
    if (!baseUrl) {
      throw new Error(
        "CaptureApiClient requires a baseUrl — pass { baseUrl } or set " +
          `$${CAPTURE_URL_ENV}. There is no default capture service.`,
      )
    }
    const dialect = options?.dialect
    if (dialect !== "pixel" && dialect !== "canonical") {
      throw new Error(
        'CaptureApiClient requires an explicit dialect: "pixel" (the gmtermux ' +
          'device service) or "canonical" (hub routes). A dialect is a choice, ' +
          "never a default.",
      )
    }
    this.baseUrl = baseUrl.replace(/\/+$/, "")
    this.dialect = dialect
    this.registerRoute = options.registerRoute ?? DEFAULT_REGISTER_ROUTE
    this.routes = routesFor(this.dialect)
    this.fetchImpl = options.fetchImpl ?? fetch
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers:
        body === undefined
          ? { accept: "application/json" }
          : { accept: "application/json", "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    if (!response.ok) {
      // The body may still carry the service's own words for the refusal.
      try {
        return await response.json()
      } catch {
        return { success: false, error: `HTTP ${response.status}` }
      }
    }
    return response.json()
  }

  async status(): Promise<RecorderWireStatus> {
    return normalizeStatus(await this.request("GET", this.routes.status))
  }

  async start(): Promise<StartWireResult> {
    return normalizeStart(await this.request("POST", this.routes.start))
  }

  async pause(): Promise<ControlResult> {
    return normalizeControl(await this.request("POST", this.routes.pause))
  }

  async resume(): Promise<ControlResult> {
    return normalizeControl(await this.request("POST", this.routes.resume))
  }

  async stop(): Promise<StopWireResult> {
    return normalizeStop(await this.request("POST", this.routes.stop))
  }

  async list(): Promise<TakeListResult> {
    return normalizeTakeList(await this.request("GET", this.routes.list))
  }

  /**
   * POST one capture record to the registry route (`registerRoute`,
   * default `/api/captures`). The record travels verbatim — including the
   * optional original `id`, honoring the id law: a capture registered later
   * keeps the name it already had.
   */
  async register(record: CaptureRegistration): Promise<RegisterWireResult> {
    return normalizeRegister(
      await this.request("POST", this.registerRoute, record),
    )
  }

  /** The playback URL for a take — ranged GET, served by the capture service. */
  audioUrl(filename: string): string {
    return `${this.baseUrl}${this.routes.audio(filename)}`
  }

  /** Where this client points and how it speaks — for logs and error copy. */
  describe(): {
    baseUrl: string
    dialect: CaptureDialect
    registerRoute: string
    canonical: CaptureRoutes
  } {
    return {
      baseUrl: this.baseUrl,
      dialect: this.dialect,
      registerRoute: this.registerRoute,
      canonical: CANONICAL_ROUTES,
    }
  }
}
