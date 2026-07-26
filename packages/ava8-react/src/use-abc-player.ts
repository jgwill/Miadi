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
 *   2. `setTimeout(endsAt * 1000)` was never cleared (fixed in `@miadi/ava8-abcjs`);
 *   3. `setIsPlaying` could land after unmount.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { createPlayer } from '@miadi/ava8-abcjs'
import type { Ava8Player, PlayerOptions } from '@miadi/ava8-abcjs'

import { useAva8 } from './context.js'
import { playerKey, sameSource, toError, useLatestRef, useStable } from './identity.js'

export interface UseAbcPlayerResult {
  play: () => void
  stop: () => void
  toggle: () => void
  isPlaying: boolean
  duration: number
  error: string | null
  ready: boolean
}

export function useAbcPlayer(abc: string, opts: PlayerOptions = {}): UseAbcPlayerResult {
  const context = useAva8()
  const source = useStable(opts.source ?? context.source, sameSource)
  const soundFontUrl = opts.soundFontUrl ?? context.soundFontUrl
  const optsRef = useLatestRef(opts)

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

  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const fail = useCallback(
    (err: unknown) => {
      const failure = toError(err)
      if (alive.current) {
        setError(failure.message)
        setIsPlaying(false)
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
          setDuration(player.durationSeconds)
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
    if (alive.current) setIsPlaying(false)
  }, [])

  const toggle = useCallback(() => {
    const player = playerRef.current
    const playing = player ? player.isPlaying : wantPlay.current
    if (playing) stop()
    else play()
  }, [play, stop])

  const key = playerKey(opts)

  useEffect(() => {
    let cancelled = false
    if (alive.current) setReady(false)

    const current = optsRef.current
    createPlayer(abc, {
      instrumentId: current.instrumentId,
      program: current.program,
      tempo: current.tempo,
      soundFontUrl,
      source,
      onEnded: () => {
        if (alive.current) setIsPlaying(false)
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
          setDuration(player.durationSeconds)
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
        setReady(false)
      }
    }
  }, [abc, key, soundFontUrl, source, fail, startPlayer, optsRef])

  return { play, stop, toggle, isPlaying, duration, error, ready }
}
