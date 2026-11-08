/**
 * iOS audio unlock, ported from `Ava8/lib/audio-context.ts`.
 */

import { getDocument, getWindow } from './env.js'

type AudioContextConstructor = new () => AudioContext

let audioContextInstance: AudioContext | null = null
let isAudioInitialized = false
let pendingUnlock: Promise<boolean> | null = null

/** The lazily created shared `AudioContext`, or `null` where there is no `window`. */
export function getAudioContext(): AudioContext | null {
  if (audioContextInstance) return audioContextInstance
  const win = getWindow()
  if (!win) return null
  try {
    const scope = win as unknown as {
      AudioContext?: AudioContextConstructor
      webkitAudioContext?: AudioContextConstructor
    }
    const Ctor = scope.AudioContext ?? scope.webkitAudioContext
    if (typeof Ctor !== 'function') return null
    audioContextInstance = new Ctor()
  } catch (err) {
    console.error('Failed to create AudioContext:', err)
    return null
  }
  return audioContextInstance
}

const UNLOCK_EVENTS = ['touchstart', 'touchend', 'click'] as const

/**
 * Resume the audio context on the first user gesture.
 *
 * The prototype registered three `{ once: true }` listeners and removed them
 * from *inside* the handler: whichever event fired first resolved the promise
 * and removed itself, and the other two stayed registered until some later,
 * unrelated gesture fired them. This version registers three plain listeners,
 * latches on the first one to arrive, and removes all three in the same tick —
 * before awaiting `resume()`, so a second gesture cannot race in behind it.
 *
 * Concurrent callers share one registration and one promise.
 */
export function unlockAudio(): Promise<boolean> {
  if (isAudioInitialized) return Promise.resolve(true)
  if (pendingUnlock) return pendingUnlock

  const context = getAudioContext()
  if (!context) return Promise.resolve(false)

  if (context.state !== 'suspended') {
    isAudioInitialized = true
    return Promise.resolve(true)
  }

  const doc = getDocument()
  if (!doc) return Promise.resolve(false)

  pendingUnlock = new Promise<boolean>((resolve) => {
    let latched = false

    const handler = (): void => {
      if (latched) return
      latched = true
      for (const event of UNLOCK_EVENTS) doc.removeEventListener(event, handler)

      void Promise.resolve(context.resume()).then(
        () => {
          isAudioInitialized = true
          pendingUnlock = null
          resolve(true)
        },
        (err: unknown) => {
          console.error('Failed to resume AudioContext:', err)
          pendingUnlock = null
          resolve(false)
        },
      )
    }

    for (const event of UNLOCK_EVENTS) doc.addEventListener(event, handler)
  })

  return pendingUnlock
}

/** The prototype's user-agent sniff, unchanged. */
export function isIOSDevice(): boolean {
  const win = getWindow()
  if (!win) return false
  const userAgent = win.navigator.userAgent.toLowerCase()
  return /iphone|ipad|ipod/.test(userAgent)
}
