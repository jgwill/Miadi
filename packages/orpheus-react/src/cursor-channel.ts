'use client'

/**
 * The private wire between `useAbcPlayer` and `useAbcCursor`.
 *
 * `useAbcCursor(player)` takes the player's *result object* and nothing else, so
 * the timing events have to travel with that object. They travel beside it
 * instead: a `WeakMap` keyed by the result. `UseAbcPlayerResult` therefore stays
 * exactly the transport a consumer reads — no channel member to explain, nothing
 * extra in `Object.keys`, and a hand-rolled object simply has no channel, which
 * `useAbcCursor` treats as "no cursor" rather than as a crash.
 *
 * `wanted` is the other half. abcjs's `TimingCallbacks` is a
 * `requestAnimationFrame` loop; building one for a player nobody is watching
 * burns a frame budget for nothing. `useAbcCursor` sets `wanted` during render —
 * before the player effect of the same pass runs — so the loop exists exactly
 * when something is going to read it.
 */

import type { AbcjsNoteTimingEvent } from '@miadi/orpheus-abcjs'

export type CursorListener = (event: AbcjsNoteTimingEvent | null) => void

export interface CursorChannel {
  /** Set during render by `useAbcCursor`. Read by the player effect that follows. */
  wanted: boolean
  subscribe(listener: CursorListener): () => void
  emit(event: AbcjsNoteTimingEvent | null): void
}

export function createCursorChannel(): CursorChannel {
  const listeners = new Set<CursorListener>()
  return {
    wanted: false,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    emit(event) {
      // A copy: a listener that unsubscribes while being notified must not
      // disturb the iteration it is inside of.
      for (const listener of [...listeners]) listener(event)
    },
  }
}

const channels = new WeakMap<object, CursorChannel>()

export function attachCursorChannel(result: object, channel: CursorChannel): void {
  channels.set(result, channel)
}

export function cursorChannelOf(result: object | null | undefined): CursorChannel | undefined {
  if (!result || typeof result !== 'object') return undefined
  return channels.get(result)
}
