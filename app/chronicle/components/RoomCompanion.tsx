"use client"

/**
 * Talking with Mia from the episode room's drawings (jgwill/smcraft Spec 84, review R7).
 *
 * The loom's Talk dock (`CompanionDock` from `@miadi/stateloom-canvas`), mounted on the
 * room's board for a reader who may write: Record speaks to this episode about what the
 * board shows, the take carrying the room's canvas context (the drawing, the level in view,
 * the step on stage, the marks waiting on Mia), so the seat's wake says which drawing the
 * person spoke at. The seat's replies read newest first; one with steps walks the board,
 * each step's words in Mia's voice while that step is lit.
 *
 * The recorder and the conversation are `createTakeRecorder` and `createCompanionThread`
 * from `@miadi/stateloom-react`, the loom's own (its `CompanionLayer.tsx`), with the same
 * rules for her voice:
 * - nothing plays while the person records or a take is being sent; a reply that arrives
 *   then waits, and plays once the take is sent;
 * - a reply that arrives while another plays waits for it to end;
 * - a reply already in the thread when the page opened is shown, not played;
 * - once the person presses play or stop, the waiting sequence is over.
 *
 * Everything reaches the service through `/api/chronicle/companion/` (the room's proxy to
 * phone-capture), each request naming the room's episode; a reply is never posted here. With a
 * `ceremony`, the conversation read and the take recorded are that ceremony's (jgwill/Miadi#1197).
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { CompanionDock, type CanvasTheme } from "@miadi/stateloom-canvas"
import {
  browserVoice,
  createCompanionThread,
  createTakeRecorder,
  replyTour,
  type CompanionReply,
  type CompanionThread,
  type RecorderSnapshot,
  type TakeRecorder,
  type ThreadSnapshot,
  type UseStage,
} from "@miadi/stateloom-react"

export const COMPANION_BASE = "/api/chronicle/companion/"
const AUTOPLAY_KEY = "miadi.diagrams.companion.autoplay"

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeLocal(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Private mode: the choice holds for this page only.
  }
}

/** What is answered per ceremony: the conversation, a take with its parts, and the voice of a reply said there. */
const OF_A_CEREMONY = /^(?:thread|takes|takes\/part|replies\/.+)(?:\?|$)/

/** A companion address with the room's episode on it, which the proxy requires, and the ceremony the dock shows. */
export function withEpisode(url: string, episode: string, ceremony?: string): string {
  if (!url.startsWith(COMPANION_BASE)) return url
  const add = (to: string, name: string, value: string) =>
    new RegExp(`[?&]${name}=`).test(to) ? to : `${to}${to.includes("?") ? "&" : "?"}${name}=${encodeURIComponent(value)}`
  const named = add(url, "episode", episode)
  return ceremony && OF_A_CEREMONY.test(url.slice(COMPANION_BASE.length)) ? add(named, "ceremony", ceremony) : named
}

const when = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

const busy = (s: RecorderSnapshot["state"]) => s === "starting" || s === "recording" || s === "sending"

const IDLE: RecorderSnapshot = { state: "idle", seconds: 0, held: 0, message: "", error: false, stored: null }
const EMPTY: ThreadSnapshot = { episode: null, items: [], presence: null, waiting: null, error: null }

export interface RoomCompanionProps {
  episode: string
  /** The ceremony whose conversation the dock shows and records into. Absent: the episode's whole conversation. */
  ceremony?: string
  /** The companion's name, as the dock says it. */
  who?: string
  stage: Pick<UseStage, "present" | "stop" | "shown">
  /** What the board shows, read at Record: kept with the take as its canvas context. */
  context: () => Record<string, unknown> | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** A phone-sized board: a reply that walks the board folds the dock first. */
  narrow: boolean
  theme?: Partial<CanvasTheme>
  className?: string
  style?: CSSProperties
}

export function RoomCompanion({ episode, ceremony, who = "Mia", stage, context, open, onOpenChange, narrow, theme, className, style }: RoomCompanionProps) {
  const [autoplay, setAutoplayState] = useState(true)
  const [rec, setRec] = useState<RecorderSnapshot>(IDLE)
  const [thread, setThread] = useState<ThreadSnapshot>(EMPTY)
  const [playing, setPlayingState] = useState<string | null>(null)
  const [unheard, setUnheard] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setAutoplayState(readLocal(AUTOPLAY_KEY) !== "0")
  }, [])

  // What the long-lived recorder and thread read when they call back.
  const stageRef = useRef(stage)
  const contextRef = useRef(context)
  const autoplayRef = useRef(autoplay)
  const narrowRef = useRef(narrow)
  const openRef = useRef(onOpenChange)
  useEffect(() => {
    stageRef.current = stage
    contextRef.current = context
    autoplayRef.current = autoplay
    narrowRef.current = narrow
    openRef.current = onOpenChange
  })
  const recRef = useRef<RecorderSnapshot>(IDLE)
  const playingRef = useRef<string | null>(null)
  const playSequence = useRef(0)
  const queue = useRef<CompanionReply[]>([])
  /** The reply stopped because the person pressed Record: its sequence goes on after the take. */
  const heldForTake = useRef(false)
  const recorder = useRef<TakeRecorder | null>(null)
  const threadRef = useRef<CompanionThread | null>(null)

  // Her voice: the reply's own recordings; a step without one is read, never spoken in a
  // voice that is not hers.
  const voice = useMemo(() => browserVoice({ recordings: true, speech: false }), [])
  // Every request names the room's episode, so the proxy can hold it to the room.
  const roomFetch = useMemo<typeof fetch>(
    () => (input, init) => fetch(typeof input === "string" ? withEpisode(input, episode, ceremony) : input, init),
    [episode, ceremony],
  )

  const setPlaying = (id: string | null) => {
    playingRef.current = id
    setPlayingState(id)
  }

  /** The latest `play`, for the calls that outlive a render (a queued reply, a callback). */
  const playRef = useRef<(reply: CompanionReply, from?: number) => Promise<void>>(async () => {})
  const play = useCallback(
    async (reply: CompanionReply, from = 0) => {
      const sequence = ++playSequence.current
      setPlaying(reply.id)
      setUnheard((u) => u.filter((id) => id !== reply.id))
      // A reply that walks the diagram needs the board: on a phone the dock folds to its button.
      if (reply.steps?.length && narrowRef.current) openRef.current(false)
      const more = queue.current.length
      setNotice(more ? `${more} more of ${who}'s replies wait after this one.` : null)
      const tour = replyTour(reply, COMPANION_BASE, who)
      tour.steps = tour.steps.map((s) => (s.audio ? { ...s, audio: withEpisode(s.audio, episode, ceremony) } : s))
      const done = await stageRef.current.present(tour, { voice, origin: who, from })
      // Another reply took the stage from this one: that play owns what follows.
      if (sequence !== playSequence.current || playingRef.current !== reply.id) return
      setPlaying(null)
      if (heldForTake.current) return
      if (!done) {
        // Stopped, or the stage was given to something else: the sequence is over.
        queue.current = []
        return
      }
      const next = queue.current.shift()
      if (next && !busy(recRef.current.state)) void playRef.current(next)
      else if (next) queue.current.unshift(next)
    },
    [voice, episode, ceremony, who],
  )
  useEffect(() => {
    playRef.current = play
  }, [play])

  const arrived = useCallback((reply: CompanionReply) => {
    const id = reply.id
    if (!autoplayRef.current) {
      setUnheard((u) => (u.includes(id) ? u : [...u, id]))
      return
    }
    if (busy(recRef.current.state) || playingRef.current) {
      setUnheard((u) => (u.includes(id) ? u : [...u, id]))
      if (!queue.current.some((r) => r.id === id)) queue.current.push(reply)
      setNotice(
        busy(recRef.current.state)
          ? `${who} replied at ${when(reply.at)}. Her voice waits until you have sent your take.`
          : `${who} replied again at ${when(reply.at)}. It plays when this one ends.`,
      )
      return
    }
    void playRef.current(reply)
  }, [who])

  // The recorder and the conversation live as long as the board.
  useEffect(() => {
    const t = createCompanionThread({ base: COMPANION_BASE, onChange: setThread, onReply: arrived, fetch: roomFetch })
    const r = createTakeRecorder({
      base: COMPANION_BASE,
      episode: () => episode,
      context: () => contextRef.current(),
      fetch: roomFetch,
      onChange: (s) => {
        const was = recRef.current.state
        recRef.current = s
        setRec(s)
        // Once a take is sent (or the microphone closed), what waited for it plays in order.
        if (!busy(was) || busy(s.state)) return
        heldForTake.current = false
        if (!autoplayRef.current || playingRef.current) return
        const next = queue.current.shift()
        if (next) void playRef.current(next)
        else setNotice(null)
      },
      onStored: (take) => t.waitFor(take),
    })
    threadRef.current = t
    recorder.current = r
    recRef.current = r.getSnapshot()
    setRec(r.getSnapshot())
    t.setEpisode(episode)
    return () => {
      r.destroy()
      t.destroy()
      threadRef.current = null
      recorder.current = null
    }
  }, [arrived, episode, roomFetch])

  // Whether the companion answers at all, said once in the dock.
  useEffect(() => {
    let live = true
    roomFetch(`${COMPANION_BASE}health`, { cache: "no-store" })
      .then((r) => r.json())
      .then((a: { success?: boolean; error?: string }) => {
        if (live) setProblem(a.success ? null : `The companion does not answer: ${a.error ?? "no reason given"}.`)
      })
      .catch((e) => live && setProblem(`The companion does not answer: ${e instanceof Error ? e.message : String(e)}.`))
    return () => {
      live = false
    }
  }, [roomFetch])

  // The clock on a take waiting for its reply.
  useEffect(() => {
    if (!thread.waiting) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [thread.waiting])

  const onRecord = useCallback(() => {
    const r = recorder.current
    if (!r) return
    if (!busy(recRef.current.state) && recRef.current.state !== "retry" && playingRef.current) {
      // Her voice and his microphone do not share the room: she stops, and what waited after
      // her plays once his take is sent.
      heldForTake.current = true
      stageRef.current.stop()
    }
    void r.press()
  }, [])

  const onPlay = useCallback((id: string, from?: number) => {
    const reply = threadRef.current?.getSnapshot().items.find((i): i is CompanionReply => i.kind === "reply" && i.id === id)
    if (!reply) return
    if (busy(recRef.current.state)) {
      setNotice(`Send your take first. Then play ${who}'s reply.`)
      return
    }
    queue.current = []
    heldForTake.current = false
    void playRef.current(reply, from)
  }, [])

  const onStop = useCallback(() => {
    queue.current = []
    heldForTake.current = false
    stageRef.current.stop()
  }, [])

  const setAutoplay = (v: boolean) => {
    setAutoplayState(v)
    writeLocal(AUTOPLAY_KEY, v ? "1" : "0")
    if (!v) queue.current = []
  }

  const waiting = thread.waiting ? { take: thread.waiting.take, seconds: Math.max(0, Math.floor((now - thread.waiting.since) / 1000)) } : null

  return (
    <CompanionDock
      open={open}
      onOpenChange={onOpenChange}
      who={who}
      episode={episode}
      presence={thread.presence}
      recorder={rec}
      onRecord={onRecord}
      items={thread.items}
      unheard={unheard}
      playing={playing}
      playingStep={playing && stage.shown?.origin === who ? stage.shown.index : null}
      onPlay={onPlay}
      onStop={onStop}
      onFeedback={(id, value) => {
        threadRef.current?.feedback(id, value).catch((e: unknown) => setProblem(`Your thumb was not kept: ${e instanceof Error ? e.message : String(e)}.`))
      }}
      autoplay={autoplay}
      onAutoplay={setAutoplay}
      waiting={waiting}
      notice={notice}
      error={problem ?? thread.error}
      theme={theme}
      className={className}
      style={style}
    />
  )
}
