/**
 * The capture lifecycle as a React hook — `idle → recording ⇄ paused → idle`,
 * mirroring the core lifecycle over any client that speaks the capture
 * envelope (`@miadi/capture-client`'s `CaptureApiClient`, or a mock).
 *
 * THE LAW this hook embodies (`rispecs/capture/capture-vocabulary.spec.md` §5, §7):
 * belonging is optional at every point.
 *
 * - `start(belonging?)` MAY freeze context — the belonging is bound to a ref
 *   **before the first await** (the Songbird rule), so a selection changed
 *   mid-flight can never attach to the wrong take. Or start carries nothing.
 * - `stop(belonging?)` MAY declare belonging — declared fields win over
 *   frozen ones — or defer: stop with nothing anywhere yields an inbox take,
 *   whole and complete, awaiting the human's later choice.
 *
 * The hook does not register the stopped take; it hands the host a
 * {@link StoppedTake} (return value, `lastTake` state, `onStop` callback)
 * carrying the effective belonging, and the host decides what to do —
 * client instance in, callbacks out.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import type {
  ControlResult,
  RecorderWireStatus,
  StartWireResult,
  StopWireResult,
} from "@miadi/capture-client"

import { isInbox, mergeBelonging, type TakeBelonging } from "./belonging.js"

/** The lifecycle slice of a capture client — what this hook actually needs. */
export interface CaptureLifecycleClient {
  status(): Promise<RecorderWireStatus>
  start(): Promise<StartWireResult>
  pause(): Promise<ControlResult>
  resume(): Promise<ControlResult>
  stop(): Promise<StopWireResult>
}

export type CaptureLifecycleState = "idle" | "recording" | "paused"

/** What a completed stop hands the host. */
export interface StoppedTake {
  /** Basename the service reported, or the one in flight, or null. */
  filename: string | null
  /** Service-reported duration when given, else the hook's own measure. */
  durationSeconds: number
  startedAt: string | null
  /** Effective belonging: stop-declared fields over start-frozen ones. */
  belonging: TakeBelonging
  /** True when no belonging was declared anywhere — an inbox take (§5). */
  inbox: boolean
  /** Provenance, when the service reported it on stop. */
  capture?: StopWireResult["capture"]
}

export interface UseCaptureLifecycleOptions {
  /** The host's client instance. This hook never builds one. */
  client: CaptureLifecycleClient
  /** Elapsed-time refresh interval while recording. Default 500ms. */
  tickMs?: number
  /** Clock, injectable for tests. Default `Date.now`. */
  now?: () => number
  /** Called with the finished take after a successful stop. */
  onStop?: (take: StoppedTake) => void
}

export interface CaptureLifecycle {
  state: CaptureLifecycleState
  /** Basename of the take in flight, or null when idle. */
  filename: string | null
  startedAt: string | null
  /** Whole seconds recorded so far (pauses excluded). Holds after stop. */
  elapsedSeconds: number
  /** True while an action is in flight; re-entrant actions are refused. */
  pending: boolean
  /** The service's words for the last refusal, or null. */
  error: string | null
  /** The take the last successful stop produced, or null. */
  lastTake: StoppedTake | null
  start: (belonging?: TakeBelonging) => Promise<StartWireResult>
  pause: () => Promise<ControlResult>
  resume: () => Promise<ControlResult>
  stop: (belonging?: TakeBelonging) => Promise<StoppedTake | null>
  /** Re-read `client.status()` and adopt the service's truth. */
  refresh: () => Promise<void>
}

const REENTRANT: ControlResult = {
  ok: false,
  error: "an action is already in flight",
}

export function useCaptureLifecycle(
  options: UseCaptureLifecycleOptions,
): CaptureLifecycle {
  const { client, onStop } = options
  const tickMs = options.tickMs ?? 500
  const nowRef = useRef(options.now ?? (() => Date.now()))
  nowRef.current = options.now ?? (() => Date.now())

  const [state, setState] = useState<CaptureLifecycleState>("idle")
  const [filename, setFilename] = useState<string | null>(null)
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastTake, setLastTake] = useState<StoppedTake | null>(null)

  /** Belonging frozen at start — bound before the first await (§7). */
  const frozenBelongingRef = useRef<TakeBelonging | undefined>(undefined)
  /** Milliseconds banked across finished recording segments. */
  const accumulatedMsRef = useRef(0)
  /** When the running segment began, or null while idle/paused. */
  const segmentStartRef = useRef<number | null>(null)
  const pendingRef = useRef(false)

  const measureMs = useCallback(() => {
    const running =
      segmentStartRef.current === null
        ? 0
        : Math.max(0, nowRef.current() - segmentStartRef.current)
    return accumulatedMsRef.current + running
  }, [])

  // Tick the elapsed clock while recording.
  useEffect(() => {
    if (state !== "recording") return undefined
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor(measureMs() / 1000))
    }, tickMs)
    return () => clearInterval(interval)
  }, [state, tickMs, measureMs])

  const fail = useCallback((message: string): ControlResult => {
    setError(message)
    return { ok: false, error: message }
  }, [])

  const start = useCallback(
    async (belonging?: TakeBelonging): Promise<StartWireResult> => {
      if (pendingRef.current) return REENTRANT
      // The Songbird rule: bind context before the first await.
      frozenBelongingRef.current = belonging
      pendingRef.current = true
      setPending(true)
      try {
        const result = await client.start()
        if (!result.ok) {
          frozenBelongingRef.current = undefined
          return fail(result.error ?? "start refused")
        }
        accumulatedMsRef.current = 0
        segmentStartRef.current = nowRef.current()
        setElapsedSeconds(0)
        setState("recording")
        setFilename(result.filename ?? null)
        setStartedAt(result.startedAt ?? null)
        setError(null)
        return result
      } catch (cause) {
        frozenBelongingRef.current = undefined
        return fail(cause instanceof Error ? cause.message : String(cause))
      } finally {
        pendingRef.current = false
        setPending(false)
      }
    },
    [client, fail],
  )

  const pause = useCallback(async (): Promise<ControlResult> => {
    if (pendingRef.current) return REENTRANT
    pendingRef.current = true
    setPending(true)
    try {
      const result = await client.pause()
      if (!result.ok) return fail(result.error ?? "pause refused")
      accumulatedMsRef.current = measureMs()
      segmentStartRef.current = null
      setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000))
      setState("paused")
      setError(null)
      return result
    } catch (cause) {
      return fail(cause instanceof Error ? cause.message : String(cause))
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }, [client, fail, measureMs])

  const resume = useCallback(async (): Promise<ControlResult> => {
    if (pendingRef.current) return REENTRANT
    pendingRef.current = true
    setPending(true)
    try {
      const result = await client.resume()
      if (!result.ok) return fail(result.error ?? "resume refused")
      segmentStartRef.current = nowRef.current()
      setState("recording")
      setError(null)
      return result
    } catch (cause) {
      return fail(cause instanceof Error ? cause.message : String(cause))
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }, [client, fail])

  const stop = useCallback(
    async (belonging?: TakeBelonging): Promise<StoppedTake | null> => {
      if (pendingRef.current) {
        fail(REENTRANT.error ?? "an action is already in flight")
        return null
      }
      pendingRef.current = true
      setPending(true)
      try {
        const result = await client.stop()
        if (!result.ok) {
          fail(result.error ?? "stop refused")
          return null
        }
        const measuredMs = measureMs()
        const measuredSeconds = Math.floor(measuredMs / 1000)
        const effective = mergeBelonging(frozenBelongingRef.current, belonging)
        const take: StoppedTake = {
          filename: result.filename ?? filename,
          durationSeconds: result.durationSeconds ?? measuredSeconds,
          startedAt,
          belonging: effective,
          inbox: isInbox(effective),
          ...(result.capture !== undefined ? { capture: result.capture } : {}),
        }
        frozenBelongingRef.current = undefined
        // Bank the final measure (start() zeroes it) so a last interval tick
        // landing between this state change and its effect cleanup re-reads
        // the same number instead of a reset clock.
        accumulatedMsRef.current = measuredMs
        segmentStartRef.current = null
        setElapsedSeconds(measuredSeconds)
        setState("idle")
        setFilename(null)
        setStartedAt(null)
        setError(null)
        setLastTake(take)
        onStop?.(take)
        return take
      } catch (cause) {
        fail(cause instanceof Error ? cause.message : String(cause))
        return null
      } finally {
        pendingRef.current = false
        setPending(false)
      }
    },
    [client, fail, filename, startedAt, measureMs, onStop],
  )

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const status = await client.status()
      setState(status.state)
      setFilename(status.filename)
      setStartedAt(status.startedAt)
      if (status.state === "recording") {
        const parsed = status.startedAt ? Date.parse(status.startedAt) : NaN
        accumulatedMsRef.current = 0
        segmentStartRef.current = Number.isFinite(parsed)
          ? parsed
          : nowRef.current()
        setElapsedSeconds(Math.floor(measureMs() / 1000))
      } else if (status.state === "idle") {
        accumulatedMsRef.current = 0
        segmentStartRef.current = null
      } else {
        // Paused: the wire does not say how long ran before the pause.
        segmentStartRef.current = null
      }
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }, [client, measureMs])

  return useMemo(
    () => ({
      state,
      filename,
      startedAt,
      elapsedSeconds,
      pending,
      error,
      lastTake,
      start,
      pause,
      resume,
      stop,
      refresh,
    }),
    [
      state,
      filename,
      startedAt,
      elapsedSeconds,
      pending,
      error,
      lastTake,
      start,
      pause,
      resume,
      stop,
      refresh,
    ],
  )
}
