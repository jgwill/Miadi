/**
 * A paired capture as a React hook: `@miadi/capture/pair`'s controller, held
 * for the life of the component, its state as React state.
 *
 * The adapters may be new objects on every render; the controller always calls
 * the latest ones, so a host can close over current props without restarting
 * a capture in flight.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import {
  CapturePairController,
  errorMessage,
  type CapturePairOptions,
  type PairAdapter,
  type PairSnapshot,
} from "@miadi/capture/pair"

export interface UsePairedCaptureOptions {
  sound: PairAdapter<any>
  movement: PairAdapter<any>
  /** Default `songbird-movement`. */
  mode?: string
  /** Called once a stop has settled, with the final state (`complete`, `partial` or `failed`). */
  onSettled?: (state: PairSnapshot) => void
  now?: CapturePairOptions["now"]
  createId?: CapturePairOptions["createId"]
}

export interface PairedCapture {
  state: PairSnapshot
  /** From the start until the stop has settled. */
  active: boolean
  /** The last start or stop that was refused or threw, in words; null after a success. */
  error: string | null
  /** Resolves with the state, or null when the start was refused. */
  start: (metadata?: Record<string, unknown>) => Promise<PairSnapshot | null>
  stop: (metadata?: Record<string, unknown>) => Promise<PairSnapshot | null>
}

const through = (latest: { current: PairAdapter<any> }): PairAdapter<any> => ({
  start: (context) => latest.current.start(context),
  stop: (context) => latest.current.stop(context),
  isComplete: (result) => (typeof latest.current.isComplete === "function" ? latest.current.isComplete(result) : result != null),
  members: (result) => (typeof latest.current.members === "function" ? latest.current.members(result) : {}),
  summary: (result) => (typeof latest.current.summary === "function" ? latest.current.summary(result) : undefined),
})

export function usePairedCapture(options: UsePairedCaptureOptions): PairedCapture {
  const sound = useRef(options.sound)
  const movement = useRef(options.movement)
  const onSettled = useRef(options.onSettled)
  sound.current = options.sound
  movement.current = options.movement
  onSettled.current = options.onSettled

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const [state, setState] = useState<PairSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  const controller = useMemo(
    () =>
      new CapturePairController({
        sound: through(sound),
        movement: through(movement),
        ...(options.mode === undefined ? {} : { mode: options.mode }),
        ...(options.now === undefined ? {} : { now: options.now }),
        ...(options.createId === undefined ? {} : { createId: options.createId }),
        onChange: (next) => {
          if (mounted.current) setState(next)
        },
      }),
    // The controller lives as long as the component; mode, now and createId are read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const start = useCallback(
    async (metadata?: Record<string, unknown>) => {
      try {
        const next = await controller.start(metadata)
        if (mounted.current) setError(next.state === "failed" ? next.errors.map((e) => e.message).join("; ") || "Nothing started" : null)
        return next
      } catch (thrown) {
        if (mounted.current) setError(errorMessage(thrown))
        return null
      }
    },
    [controller],
  )

  const stop = useCallback(
    async (metadata?: Record<string, unknown>) => {
      try {
        const next = await controller.stop(metadata)
        if (mounted.current) setError(null)
        onSettled.current?.(next)
        return next
      } catch (thrown) {
        if (mounted.current) setError(errorMessage(thrown))
        return null
      }
    },
    [controller],
  )

  const current = state ?? controller.getState()
  return { state: current, active: controller.isActive(), error, start, stop }
}
