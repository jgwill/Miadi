/**
 * `@miadi/capture/pair` — two captures started and stopped as one.
 *
 * Lifted from gmtermux `web/lib/capture-pair-controller.js` (#73), which pairs
 * Songbird (sound) with the Movement Studio (movement). Adapters own the
 * devices. The controller owns one lifecycle:
 *
 * - start both, and remember which actually started;
 * - stop every one that is active, and wait through their processing;
 * - report `complete`, `partial` or `failed` without discarding a sibling that
 *   succeeded.
 *
 * No Node import and no DOM: a browser page and a server drive the same
 * controller. Nothing here touches a file; the members an adapter reports are
 * names the host stores (for instance as a composition's capture bundle).
 */

export type PairChannelName = "sound" | "movement"

export type PairState = "idle" | "starting" | "recording" | "stopping" | "processing" | "complete" | "partial" | "failed"

/** What every adapter is handed: the pair's id, mode, start time and the host's metadata. */
export interface PairContext {
  id: string
  mode: string
  startedAt: string
  metadata: Record<string, unknown>
}

/** One device of the pair. `start` and `stop` may be async; a throw is that channel's failure, not the pair's. */
export interface PairAdapter<StopResult = unknown> {
  start(context: PairContext): unknown
  stop(context: PairContext): StopResult | Promise<StopResult>
  /** Did the stop produce every output it declares? Default: a stop result that is not null or undefined. */
  isComplete?(result: StopResult): boolean
  /** The files the stop produced, by member name (`voice`, `songbirdMidi`, `movement`, `movementSummary`…). */
  members?(result: StopResult): Record<string, string> | null | undefined
  /** A small view of the result to keep in the state. */
  summary?(result: StopResult): unknown
}

export interface PairChannel {
  started: boolean
  complete: boolean
  error?: string
  result?: unknown
}

export interface PairError {
  channel: string
  stage: "start" | "stop" | "process"
  message: string
}

export interface PairSnapshot {
  id: string
  mode: string
  state: PairState
  startedAt: string
  stoppedAt: string
  channels: Partial<Record<PairChannelName, PairChannel>>
  members: Record<string, string>
  errors: PairError[]
}

export interface CapturePairOptions {
  sound: PairAdapter<any>
  movement: PairAdapter<any>
  /** Called with a copy of the state after every change. */
  onChange?: (state: PairSnapshot) => void
  now?: () => number
  createId?: (now: number) => string
  /** Default `songbird-movement`. */
  mode?: string
}

/** A thrown value's words. */
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error && (error as { message?: unknown }).message) {
    return String((error as { message: unknown }).message)
  }
  return String(error || "Unknown capture error")
}

/** `capture-pair-<yyyymmddhhmmss>-<six random characters>`. */
export function defaultId(now: number): string {
  const stamp = new Date(now).toISOString().replace(/[^0-9]/g, "").slice(0, 14)
  return `capture-pair-${stamp}-${Math.random().toString(36).slice(2, 8)}`
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const NAMES: readonly PairChannelName[] = ["sound", "movement"]
const ACTIVE_STATES: ReadonlySet<PairState> = new Set(["starting", "recording", "stopping", "processing"])

export class CapturePairController {
  private readonly adapters: Record<PairChannelName, PairAdapter<any>>
  private readonly onChange: (state: PairSnapshot) => void
  private readonly now: () => number
  private readonly createId: (now: number) => string
  private readonly active = new Set<PairChannelName>()
  private busy = false
  private snapshot: PairSnapshot

  constructor(options: CapturePairOptions) {
    if (!options?.sound || !options?.movement) throw new Error("Paired capture requires sound and movement adapters")
    this.adapters = { sound: options.sound, movement: options.movement }
    this.onChange = typeof options.onChange === "function" ? options.onChange : () => {}
    this.now = typeof options.now === "function" ? options.now : Date.now
    this.createId = typeof options.createId === "function" ? options.createId : defaultId
    this.snapshot = {
      id: "",
      mode: options.mode || "songbird-movement",
      state: "idle",
      startedAt: "",
      stoppedAt: "",
      channels: {},
      members: {},
      errors: [],
    }
  }

  /** A copy of the current state. */
  getState(): PairSnapshot {
    return clone(this.snapshot)
  }

  /** True from the moment a start begins until the stop has settled. */
  isActive(): boolean {
    return this.active.size > 0 || ACTIVE_STATES.has(this.snapshot.state)
  }

  private emit(): void {
    this.onChange(this.getState())
  }

  /** Start both. One that fails to start is recorded; the pair records with the other. */
  async start(metadata?: Record<string, unknown>): Promise<PairSnapshot> {
    if (this.busy || this.isActive()) throw new Error("A paired capture is already active")
    this.busy = true
    try {
      const startedMs = this.now()
      const context: PairContext = {
        id: this.createId(startedMs),
        mode: this.snapshot.mode,
        startedAt: new Date(startedMs).toISOString(),
        metadata: metadata || {},
      }
      this.snapshot = {
        id: context.id,
        mode: context.mode,
        state: "starting",
        startedAt: context.startedAt,
        stoppedAt: "",
        channels: { sound: { started: false, complete: false }, movement: { started: false, complete: false } },
        members: {},
        errors: [],
      }
      this.emit()

      const settled = await Promise.allSettled(NAMES.map((name) => Promise.resolve().then(() => this.adapters[name].start(context))))
      settled.forEach((result, index) => {
        const name = NAMES[index]!
        const channel = this.snapshot.channels[name]!
        if (result.status === "fulfilled") {
          this.active.add(name)
          channel.started = true
        } else {
          const message = errorMessage(result.reason)
          channel.error = message
          this.snapshot.errors.push({ channel: name, stage: "start", message })
        }
      })
      this.snapshot.state = this.active.size > 0 ? "recording" : "failed"
    } finally {
      this.busy = false
    }
    this.emit()
    return this.getState()
  }

  /**
   * Stop every channel that started, and wait for all of them to finish
   * processing. `complete` needs both channels complete and no error;
   * otherwise `partial` when anything started, `failed` when nothing did.
   */
  async stop(metadata?: Record<string, unknown>): Promise<PairSnapshot> {
    if (this.busy) throw new Error("Paired capture is already changing state")
    if (this.active.size === 0) throw new Error("No paired capture is active")
    this.busy = true
    try {
      this.snapshot.state = "stopping"
      this.emit()

      const names = [...this.active]
      const context: PairContext = {
        id: this.snapshot.id,
        mode: this.snapshot.mode,
        startedAt: this.snapshot.startedAt,
        metadata: metadata || {},
      }
      const stops = names.map((name) => Promise.resolve().then(() => this.adapters[name].stop(context)))
      this.snapshot.state = "processing"
      this.emit()
      const settled = await Promise.allSettled(stops)

      settled.forEach((result, index) => {
        const name = names[index]!
        const channel = this.snapshot.channels[name]!
        if (result.status === "rejected") {
          const message = errorMessage(result.reason)
          channel.error = message
          this.snapshot.errors.push({ channel: name, stage: "stop", message })
          return
        }
        const adapter = this.adapters[name]
        try {
          if (typeof adapter.summary === "function") channel.result = adapter.summary(result.value) ?? null
          const complete = typeof adapter.isComplete === "function" ? adapter.isComplete(result.value) : result.value != null
          channel.complete = complete === true
          if (typeof adapter.members === "function") Object.assign(this.snapshot.members, adapter.members(result.value) || {})
        } catch (error) {
          channel.complete = false
          this.snapshot.errors.push({ channel: name, stage: "process", message: errorMessage(error) })
        }
        if (!channel.complete) {
          const incomplete = `${name} did not finish every declared output`
          channel.error = channel.error ?? incomplete
          if (!this.snapshot.errors.some((error) => error.channel === name && error.stage === "process")) {
            this.snapshot.errors.push({ channel: name, stage: "process", message: incomplete })
          }
        }
      })

      this.snapshot.stoppedAt = new Date(this.now()).toISOString()
      const channels = Object.values(this.snapshot.channels)
      const completeCount = channels.filter((channel) => channel!.complete).length
      const startedCount = channels.filter((channel) => channel!.started).length
      this.snapshot.state =
        completeCount === 2 && this.snapshot.errors.length === 0 ? "complete" : completeCount > 0 || startedCount > 0 ? "partial" : "failed"
      this.active.clear()
    } finally {
      this.busy = false
    }
    this.emit()
    return this.getState()
  }
}
