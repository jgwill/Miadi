'use client'

/**
 * `useAbcPlayer` — the playback half of the prototype's `EchoComposer`, freed
 * from its form.
 *
 * `components/echo-composer.tsx` was 403 lines in which a synth ref
 * (line 39), a teardown routine (86-120) and a 60-line `togglePlay` (187-248)
 * were fused to a `react-hook-form`, a `sonner` toaster, four `lucide-react`
 * icons and six shadcn components. Everything musical in that file is here or
 * one layer down; everything visual stayed in the app.
 *
 * Three things the prototype got wrong and this hook does not:
 *   1. teardown ran on unmount only, so changing the tune while playing left the
 *      old synth sounding;
 *   2. `setTimeout(endsAt * 1000)` was never cleared (fixed in `@miadi/orpheus-abcjs`);
 *   3. `setIsPlaying` could land after unmount.
 */

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

import { clampVolume, createPlayer } from '@miadi/orpheus-abcjs'
import type { AbcjsProgressUnit, Ava8Player, PlayerOptions } from '@miadi/orpheus-abcjs'

import { useAva8 } from './context.js'
import { attachCursorChannel, createCursorChannel } from './cursor-channel.js'
import type { CursorChannel } from './cursor-channel.js'
import { playerKey, sameSource, toError, useLatestRef, useStable } from './identity.js'

export interface UseAbcPlayerOptions extends PlayerOptions {
  /**
   * While `false`, no player is built and `ready` stays `false`. Default `true`.
   *
   * This is how `<AbcPlayer>` waits for the engraved tune. A player built before
   * `renderScore` returns has no `visualObj` to be handed, so abcjs parses the
   * ABC a second time into a detached target and every cursor event addresses
   * nodes that are not on the page — and rebuilding the player when the real
   * `visualObj` finally arrives would cut off a tune that had already started.
   */
  enabled?: boolean
}

export interface UseAbcPlayerResult {
  play(): void
  stop(): void
  toggle(): void
  pause(): void
  resume(): void
  seek(position: number, units?: AbcjsProgressUnit): void
  setVolume(v: number): void
  isPlaying: boolean
  /** Held mid-tune by `pause()`. `stop()` and a fresh `play()` both clear it. */
  isPaused: boolean
  /**
   * Milliseconds into the tune, read live.
   *
   * **A ref-backed getter, not state** — reading it never schedules a render and
   * it never schedules one for you. abcjs's timing fires on every animation
   * frame; publishing that as React state would re-render the host's whole
   * subtree sixty times a second for a number most consumers only want on a
   * transition. It is refreshed by every state change this hook does publish
   * (play, pause, stop, seek, ready). For a moving readout — a progress bar, a
   * timecode — drive your own `requestAnimationFrame` and read this each frame.
   */
  currentMs: number
  /**
   * Seconds the tune takes.
   *
   * Named exactly as `Ava8Player.durationSeconds` one layer down. It was
   * `duration` here until 0.2.0; see the README's 0.2.0 note.
   */
  durationSeconds: number
  /** 0..1, the level the player is actually at — already clamped. */
  volume: number
  error: string | null
  ready: boolean
}

export function useAbcPlayer(abc: string, opts: UseAbcPlayerOptions = {}): UseAbcPlayerResult {
  const context = useAva8()
  const source = useStable(opts.source ?? context.source, sameSource)
  const soundFontUrl = opts.soundFontUrl ?? context.soundFontUrl
  const optsRef = useLatestRef(opts)
  const enabled = opts.enabled ?? true
  const visualObj = opts.visualObj
  const wantedVolume = opts.volume

  // Declared first on purpose: React runs an unmounting component's cleanups in
  // the order their effects were created, so this one flips `alive` to false
  // before the player effect below tears the synth down — which is what keeps
  // every `setState` in this hook off an unmounted tree.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const playerRef = useRef<Ava8Player | null>(null)
  const wantPlay = useRef(false)
  const channelRef = useRef<CursorChannel | null>(null)
  channelRef.current ??= createCursorChannel()
  const channel = channelRef.current

  // The one render `currentMs` is allowed to schedule: a seek moves the playhead
  // without moving any other state, and a getter nobody re-reads shows nothing.
  const [, bumpPlayhead] = useReducer((n: number) => n + 1, 0)

  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [durationSeconds, setDurationSeconds] = useState(0)
  const [volume, setVolumeState] = useState(() => clampVolume(opts.volume ?? 1))
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const fail = useCallback(
    (err: unknown) => {
      const failure = toError(err)
      if (alive.current) {
        setError(failure.message)
        setIsPlaying(false)
        setIsPaused(false)
      }
      optsRef.current.onError?.(failure)
    },
    [optsRef],
  )

  const startPlayer = useCallback(
    (player: Ava8Player) => {
      void player
        .play()
        .then(() => {
          // A player replaced while its soundfont downloaded must not publish
          // its state over the live one.
          if (!alive.current || playerRef.current !== player) return
          setIsPlaying(player.isPlaying)
          setIsPaused(false)
          setDurationSeconds(player.durationSeconds)
          setVolumeState(player.volume)
          if (player.isPlaying) setError(null)
        })
        .catch(fail)
    },
    [fail],
  )

  const play = useCallback(() => {
    const player = playerRef.current
    if (!player) {
      // Pressed before the synth finished loading: remember, and start as soon
      // as it exists. The prototype dropped the click.
      wantPlay.current = true
      return
    }
    startPlayer(player)
  }, [startPlayer])

  const stop = useCallback(() => {
    wantPlay.current = false
    playerRef.current?.stop()
    if (alive.current) {
      setIsPlaying(false)
      setIsPaused(false)
    }
  }, [])

  const toggle = useCallback(() => {
    const player = playerRef.current
    const playing = player ? player.isPlaying : wantPlay.current
    if (playing) stop()
    else play()
  }, [play, stop])

  const pause = useCallback(() => {
    const player = playerRef.current
    if (!player || !player.isPlaying) return
    player.pause()
    if (alive.current) {
      setIsPlaying(false)
      setIsPaused(true)
    }
  }, [])

  const resume = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    player.resume()
    if (alive.current) {
      setIsPlaying(player.isPlaying)
      setIsPaused(false)
    }
  }, [])

  const seek = useCallback(
    (position: number, units?: AbcjsProgressUnit) => {
      playerRef.current?.seek(position, units)
      if (alive.current) bumpPlayhead()
    },
    [bumpPlayhead],
  )

  const setVolume = useCallback((v: number) => {
    playerRef.current?.setVolume(v)
    if (alive.current) setVolumeState(clampVolume(v))
  }, [])

  const key = playerKey(opts)

  useEffect(() => {
    let cancelled = false
    if (alive.current) setReady(false)

    if (enabled) {
      const current = optsRef.current
      // The timing loop is built only when something reads it: a mounted
      // `useAbcCursor` (which sets `wanted` during render, before this effect),
      // or a consumer's own `onEvent`/`onBeat`.
      const wantsEvents = channel.wanted || current.onEvent !== undefined

      createPlayer(abc, {
        instrumentId: current.instrumentId,
        program: current.program,
        tempo: current.tempo,
        soundFontUrl,
        source,
        visualObj,
        volume: current.volume,
        beatSubdivisions: current.beatSubdivisions,
        ...(wantsEvents
          ? {
              onEvent: (event) => {
                channel.emit(event)
                optsRef.current.onEvent?.(event)
              },
            }
          : {}),
        ...(current.onBeat
          ? {
              onBeat: (beat, totalBeats, totalTime) => {
                optsRef.current.onBeat?.(beat, totalBeats, totalTime)
              },
            }
          : {}),
        onEnded: () => {
          if (alive.current) {
            setIsPlaying(false)
            setIsPaused(false)
          }
          channel.emit(null)
          optsRef.current.onEnded?.()
        },
        onError: fail,
      })
        .then((player) => {
          if (cancelled) {
            player.destroy()
            return
          }
          playerRef.current = player
          if (alive.current) {
            setDurationSeconds(player.durationSeconds)
            setVolumeState(player.volume)
            setReady(true)
            setError(null)
          }
          if (wantPlay.current) {
            wantPlay.current = false
            startPlayer(player)
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) fail(err)
        })
    }

    return () => {
      cancelled = true
      const player = playerRef.current
      playerRef.current = null
      wantPlay.current = false
      // The whole point: the old synth is destroyed *here*, in the cleanup React
      // runs before the next effect — so a tune swap can never leave two synths
      // alive, let alone two sounding.
      if (player) player.destroy()
      if (alive.current) {
        setIsPlaying(false)
        setIsPaused(false)
        setReady(false)
      }
    }
  }, [abc, key, enabled, visualObj, soundFontUrl, source, channel, fail, startPlayer, optsRef])

  // Volume travels to the live player rather than through `playerKey`: moving a
  // slider must not rebuild a synth in the middle of a tune.
  useEffect(() => {
    if (typeof wantedVolume !== 'number') return
    const player = playerRef.current
    if (!player) return
    player.setVolume(wantedVolume)
    if (alive.current) setVolumeState(player.volume)
  }, [wantedVolume, ready])

  const result: UseAbcPlayerResult = {
    play,
    stop,
    toggle,
    pause,
    resume,
    seek,
    setVolume,
    isPlaying,
    isPaused,
    currentMs: 0,
    durationSeconds,
    volume,
    error,
    ready,
  }

  // Enumerable, so it is still a key of the render-prop state; a getter, so no
  // animation frame ever costs a render. See the JSDoc on `currentMs`.
  Object.defineProperty(result, 'currentMs', {
    enumerable: true,
    configurable: true,
    get: () => playerRef.current?.currentMs ?? 0,
  })

  attachCursorChannel(result, channel)
  return result
}
