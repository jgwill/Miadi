/**
 * A dependency-free fetch client over the recording envelope.
 *
 * Layering, same shape as the voice stack:
 *
 *     @miadi/recording          capability, in-process, owns the microphone
 *       ▲
 *     recording service         gmtermux Pixel Recorder today; hub routes later
 *       ▲
 *     @miadi/recording-client   THIS — envelope + fetch, browser-safe
 *       ▲
 *     UI panels, MCP tools, scripts
 *
 * The client never learns which dialect it is speaking beyond the route table;
 * every answer is normalized into the same shapes (`envelope.ts`), and every
 * malformed entry is dropped and counted rather than passed along.
 */

import {
  CANONICAL_ROUTES,
  normalizeControl,
  normalizeStart,
  normalizeStatus,
  normalizeStop,
  normalizeTakeList,
  routesFor,
} from "./envelope.js"
import type {
  ControlResult,
  RecorderWireStatus,
  RecordingDialect,
  RecordingRoutes,
  StartWireResult,
  StopWireResult,
  TakeListResult,
} from "./envelope.js"

/** Where the recorder lives when nobody says: the local pixel recorder. */
export const DEFAULT_RECORDER_URL = "https://127.0.0.1:8768"

/** Environment override, read only where an environment exists. */
export const RECORDER_URL_ENV = "MIADI_RECORDER_URL"

function envRecorderUrl(): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined
  const value = process.env[RECORDER_URL_ENV]
  return value && value.length > 0 ? value : undefined
}

export interface RecordingClientOptions {
  /** Service origin. Default: $MIADI_RECORDER_URL, else the local pixel URL. */
  baseUrl?: string
  /** `pixel` (gmtermux today, the default) or `canonical` (hub routes). */
  dialect?: RecordingDialect
  /** Injectable fetch, for tests and exotic runtimes. Default: global fetch. */
  fetchImpl?: typeof fetch
  /** Per-request timeout. Default 10s — a recorder answers fast or not at all. */
  timeoutMs?: number
}

export class RecordingApiClient {
  readonly baseUrl: string
  readonly dialect: RecordingDialect
  private readonly routes: RecordingRoutes
  private readonly fetchImpl: typeof fetch
  private readonly timeoutMs: number

  constructor(options: RecordingClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? envRecorderUrl() ?? DEFAULT_RECORDER_URL).replace(
      /\/+$/,
      "",
    )
    this.dialect = options.dialect ?? "pixel"
    this.routes = routesFor(this.dialect)
    this.fetchImpl = options.fetchImpl ?? fetch
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  private async request(method: "GET" | "POST", path: string): Promise<unknown> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: { accept: "application/json" },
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

  /** The playback URL for a take — ranged GET, served by the recorder. */
  audioUrl(filename: string): string {
    return `${this.baseUrl}${this.routes.audio(filename)}`
  }

  /** Where this client points and how it speaks — for logs and error copy. */
  describe(): { baseUrl: string; dialect: RecordingDialect; canonical: RecordingRoutes } {
    return { baseUrl: this.baseUrl, dialect: this.dialect, canonical: CANONICAL_ROUTES }
  }
}
