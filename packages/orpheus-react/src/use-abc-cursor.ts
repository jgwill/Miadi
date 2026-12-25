'use client'

/**
 * `useAbcCursor` — show where the tune is being played, on the score the reader
 * is looking at.
 *
 * The prototype had no cursor at all, and until 0.2.0 neither did this package:
 * `<AbcPlayer>` ran `AbcScore` and `useAbcPlayer` side by side off the same ABC
 * string, so abcjs engraved the tune twice — once onto the page, once into the
 * throwaway `'*'` target `createPlayer` used to parse. Timing events addressed
 * that second, detached engraving. They were real nodes with real classes, and
 * nothing on screen ever changed.
 *
 * `PlayerOptions.visualObj` in `@miadi/ava8-abcjs@0.2.0` is what closes that: the
 * engraved tune is handed to the player, so `event.elements` are the very `<g>`
 * nodes in the container React rendered. This hook writes a class name onto them
 * and takes it off again.
 *
 * **No CSS ships with it.** One line in your own stylesheet:
 *
 * ```css
 * .ava8-cursor { fill: #e26d5c; stroke: #e26d5c; }
 * ```
 */

import { useCallback, useEffect, useRef } from 'react'

import { cursorChannelOf } from './cursor-channel.js'
import { useLatestRef } from './identity.js'
import type { UseAbcPlayerResult } from './use-abc-player.js'

/** The class name written onto the notes being played, when you name none. */
export const defaultCursorClassName = 'ava8-cursor'

export interface UseAbcCursorOptions {
  /** Default `'ava8-cursor'`. */
  className?: string
}

/** Every node of a timing event, flattened out of abcjs's `Element[][]`. */
function elementsOf(elements: Element[][] | undefined): Element[] {
  if (!Array.isArray(elements)) return []
  const flat: Element[] = []
  for (const group of elements) {
    if (!Array.isArray(group)) continue
    for (const node of group) {
      if (node && typeof (node as Element).classList === 'object') flat.push(node)
    }
  }
  return flat
}

/**
 * Follow playback with a class name.
 *
 * @param player  the result of `useAbcPlayer`, in the same component. The timing
 *   events travel beside that object rather than on it, so a hand-built object
 *   with the same shape has no events to give — the hook does nothing rather
 *   than throwing.
 */
export function useAbcCursor(player: UseAbcPlayerResult, opts: UseAbcCursorOptions = {}): void {
  const className = opts.className ?? defaultCursorClassName
  const channel = cursorChannelOf(player)

  // Render phase, idempotent: the player effect of this very pass runs after
  // this line and reads the flag, so a cursor mounted with its player gets a
  // timing loop and a player nobody watches does not. React double-invoking
  // render under StrictMode sets `true` twice, which is `true`.
  if (channel) channel.wanted = true

  const classNameRef = useLatestRef(className)
  // What is painted right now, with the class it was painted with — removing a
  // class the consumer has since renamed would leave the old one stuck on.
  const painted = useRef<{ className: string; nodes: Element[] }>({ className, nodes: [] })

  const clear = useCallback(() => {
    const { className: applied, nodes } = painted.current
    painted.current = { className: applied, nodes: [] }
    for (const node of nodes) node.classList.remove(applied)
  }, [])

  useEffect(() => {
    if (!channel) return
    const unsubscribe = channel.subscribe((event) => {
      clear()
      // abcjs signals the end of the tune with a null event.
      if (!event) return
      const applied = classNameRef.current
      const nodes = elementsOf(event.elements)
      for (const node of nodes) node.classList.add(applied)
      painted.current = { className: applied, nodes }
    })
    return () => {
      unsubscribe()
      clear()
    }
  }, [channel, clear, classNameRef])

  // Stopping takes the cursor off; pausing leaves it exactly where the music
  // stopped, which is the whole reason a reader pauses.
  const idle = !player.isPlaying && !player.isPaused
  useEffect(() => {
    if (idle) clear()
  }, [idle, clear])
}
