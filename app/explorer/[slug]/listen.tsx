"use client"

// Listening to an exploration: the whole file read aloud part after part, from its start or from
// any part, an answer heard on its own, and a player at the bottom of the screen that says where
// the voice is. One voice for the page, the browser's own, through @miadi/capture-ui's
// useReadAloud: nothing leaves the device. A recorded answer pauses the voice, so the voice is
// never in the person's words. Ref: jgwill/Miadi#966.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useReadAloud, type ReadAloud } from "@miadi/capture-ui"
import { ArrowDownToLine, CircleDot, CirclePause, Headphones, ListOrdered, Pause, Play, SkipBack, SkipForward, Volume2, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"

export interface ListenPart {
  id: string
  title: string
  text: string
  /** An answer: heard when asked for, passed over when the file is read through. */
  alone?: boolean
}

const LIVE = "#6cc28a"
const ICON = { flex: "0 0 auto" as const }
const BUTTON = {
  alignItems: "center",
  border: `1px solid ${PALETTE.border}`,
  borderRadius: 8,
  color: PALETTE.text,
  cursor: "pointer",
  display: "inline-flex",
  fontSize: 14,
  gap: 6,
  minHeight: 40,
  padding: "6px 12px",
} as const
const SQUARE = { ...BUTTON, flex: "0 0 auto", height: 40, justifyContent: "center", padding: 0, width: 40 } as const
const WHILE_RECORDING = "Stop recording first: the voice would be heard in your answer"

interface Listening {
  reader: ReadAloud
  parts: ListenPart[]
  read: ListenPart[]
  /** An answer is being recorded: the voice keeps quiet until every take ends. */
  recording: boolean
  /** One answer box's take, by the box's key: a box that mounts idle cannot end another box's take. */
  setRecording(key: string, busy: boolean): void
  /** A jump on the page: the person goes somewhere else, and the page stops following the voice. */
  unfollow(): void
  /** The page follows the voice until the person scrolls on their own. */
  following: boolean
  follow(): void
  /** A press on a listen control: the page follows the voice again. */
  start(id?: string): void
  resume(): void
  next(): void
  previous(): void
}

const Context = createContext<Listening | null>(null)

function useListening(): Listening | null {
  return useContext(Context)
}

/** For the answer box `key`: its take pauses the voice, and listening waits until every take ends. */
export function useListenHold(key: string): (recording: boolean) => void {
  const set = useListening()?.setRecording
  return useCallback((recording: boolean) => set?.(key, recording), [set, key])
}

/** Minutes a voice takes to read the words, at about 160 a minute. */
function minutesOf(parts: ListenPart[]): number {
  const words = parts.reduce((n, p) => n + (p.text.match(/\S+/g)?.length ?? 0), 0)
  return Math.max(1, Math.round(words / 160))
}

const typing = () => {
  const active = document.activeElement
  return !!active && (active.tagName === "TEXTAREA" || active.tagName === "INPUT" || (active as HTMLElement).isContentEditable)
}

export function ListenProvider({ parts, children }: { parts: ListenPart[]; children: ReactNode }) {
  const reader = useReadAloud(parts)
  const read = useMemo(() => parts.filter((p) => !p.alone), [parts])
  const [takes, setTakes] = useState<ReadonlySet<string>>(() => new Set())
  const recording = takes.size > 0
  const [following, setFollowing] = useState(true)
  const followingRef = useRef(true)
  const readerRef = useRef(reader)
  readerRef.current = reader
  const live = reader.state !== "idle"

  const setFollow = useCallback((on: boolean) => {
    followingRef.current = on
    setFollowing(on)
  }, [])

  // Stable, because the answer box tells it of every take: a recording pauses the voice where it is.
  const setRecording = useCallback((key: string, busy: boolean) => {
    setTakes((now) => {
      if (busy === now.has(key)) return now
      const next = new Set(now)
      if (busy) next.add(key)
      else next.delete(key)
      return next
    })
    if (busy && readerRef.current.state === "reading") readerRef.current.pause()
  }, [])

  // A person who scrolls on their own keeps their place: the page stops following the voice.
  useEffect(() => {
    if (!live) return
    const off = () => {
      if (followingRef.current) setFollow(false)
    }
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (["PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End", " "].includes(e.key) && !target?.closest("textarea, input, button, summary, a, [contenteditable]")) off()
    }
    // A press on the scrollbar lands on the document element itself, never on the page's content.
    const bar = (e: PointerEvent) => {
      if (e.target === document.documentElement) off()
    }
    window.addEventListener("wheel", off, { passive: true })
    window.addEventListener("touchmove", off, { passive: true })
    window.addEventListener("keydown", key)
    window.addEventListener("hashchange", off)
    window.addEventListener("pointerdown", bar)
    return () => {
      window.removeEventListener("wheel", off)
      window.removeEventListener("touchmove", off)
      window.removeEventListener("keydown", key)
      window.removeEventListener("hashchange", off)
      window.removeEventListener("pointerdown", bar)
    }
  }, [live, setFollow])

  const show = useCallback((id: string | null) => {
    const element = id ? document.getElementById(id) : null
    if (!element) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    element.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
  }, [])

  // The part being read is marked where it stands on the page, live while read and gold while paused,
  // and brought into view when the voice reaches it, unless the person is typing or has scrolled away.
  useEffect(() => {
    if (!reader.current) return
    const element = document.getElementById(reader.current)
    if (!element) return
    element.setAttribute("data-reading", reader.state === "paused" ? "paused" : "reading")
    return () => element.removeAttribute("data-reading")
  }, [reader.current, reader.state])

  useEffect(() => {
    if (!reader.current || !followingRef.current || typing()) return
    const element = document.getElementById(reader.current)
    if (!element) return
    const rect = element.getBoundingClientRect()
    if (rect.top < 0 || rect.top > window.innerHeight * 0.6) show(reader.current)
  }, [reader.current, show])

  const value = useMemo<Listening>(
    () => ({
      reader,
      parts,
      read,
      recording,
      setRecording,
      following,
      unfollow: () => setFollow(false),
      follow: () => {
        setFollow(true)
        show(reader.current)
      },
      start: (id?: string) => {
        setFollow(true)
        reader.start(id)
      },
      resume: () => {
        setFollow(true)
        reader.resume()
      },
      next: () => {
        setFollow(true)
        reader.next()
      },
      previous: () => {
        setFollow(true)
        reader.previous()
      },
    }),
    [reader, parts, read, recording, setRecording, following, setFollow, show],
  )

  return (
    <Context.Provider value={value}>
      <style>{`
        [data-reading] { position: relative; scroll-margin-top: 12px; }
        [data-reading]::before { border-radius: 2px; bottom: 14px; content: ""; left: -9px; position: absolute; top: 2px; width: 3px; }
        figure[data-reading]::before { bottom: 2px; }
        [data-reading="reading"]::before { background: ${LIVE}; }
        [data-reading="paused"]::before { background: ${PALETTE.accent}; }
      `}</style>
      {children}
      {live && <div aria-hidden style={{ height: 96 }} />}
      {live && <Player />}
    </Context.Provider>
  )
}

/** Under the files: listen to this one from its start, or go to one of its parts. */
export function ListenBar() {
  const listening = useListening()
  const [open, setOpen] = useState(false)
  if (!listening) return null
  const { reader, read, recording } = listening
  const titled = read.filter((p) => p.title)
  const label = reader.state === "reading" ? "Pause" : reader.state === "paused" ? "Resume" : "Listen to this file"
  const title = recording ? WHILE_RECORDING : reader.state === "reading" ? "Pause the voice" : reader.state === "paused" ? "Resume the voice where it paused" : "Read this file aloud, part after part"
  return (
    <div style={{ display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", marginBottom: 16 }}>
      <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
        {reader.supported && (
          <button
            type="button"
            className="miadi-press"
            style={BUTTON}
            title={title}
            disabled={recording}
            onClick={() => (reader.state === "idle" ? listening.start() : reader.state === "paused" ? listening.resume() : reader.pause())}
          >
            {reader.state === "reading" ? <Pause aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : reader.state === "paused" ? <Play aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Headphones aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {label}
          </button>
        )}
        {titled.length > 2 && (
          <button type="button" className="miadi-press" style={{ ...BUTTON, ...(open ? { borderColor: PALETTE.accent } : {}) }} aria-expanded={open} aria-controls="explorer-parts" onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ListOrdered aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {open ? "Close the parts" : "Go to a part"}
          </button>
        )}
        <span className="miadi-facts" style={{ color: "#959595", fontFamily: FONT_MONO, fontSize: 12 }}>
          <span>{read.length === 1 ? "1 part" : `${read.length} parts`}</span>
          {reader.supported && <span>about {minutesOf(read)} min aloud</span>}
        </span>
      </div>
      {open && (
        <ol id="explorer-parts" style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 4, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 6 }}>
          {titled.map((p) => {
            const here = reader.current === p.id
            return (
              <li key={p.id} style={{ minWidth: 0 }}>
                <a
                  href={`#${p.id}`}
                  className="miadi-press miadi-row"
                  aria-current={here ? "location" : undefined}
                  onClick={() => {
                    listening.unfollow()
                    setOpen(false)
                  }}
                  style={{ alignItems: "center", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 8, minHeight: 40, minWidth: 0, padding: "3px 3px 3px 10px", textDecoration: "none" }}
                >
                  {here && reader.state === "reading" && <CircleDot aria-label="being read" size={15} strokeWidth={1.9} style={{ ...ICON, color: LIVE }} />}
                  {here && reader.state === "paused" && <CirclePause aria-label="paused here" size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />}
                  <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</span>
                  <span aria-hidden style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", width: 34 }}>
                    <ArrowDownToLine size={15} strokeWidth={1.9} />
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

/** In each part: read the file aloud from here, or pause and resume while this part is being read. */
export function ListenFromHere({ id, title }: { id: string; title: string }) {
  const listening = useListening()
  if (!listening?.reader.supported) return null
  const { reader, recording } = listening
  const here = reader.current === id
  const verb = here && reader.state === "reading" ? "Pause" : here ? "Resume" : "Listen from here"
  const label = recording ? WHILE_RECORDING : `${verb}: ${title}`
  return (
    <button
      type="button"
      className="miadi-press"
      style={{ ...SQUARE, ...(here ? { borderColor: PALETTE.accent } : {}) }}
      aria-label={label}
      title={label}
      disabled={recording}
      onClick={() => (here && reader.state === "reading" ? reader.pause() : here ? listening.resume() : listening.start(id))}
    >
      {here && reader.state === "reading" ? <Pause aria-hidden size={16} strokeWidth={1.9} /> : here ? <Play aria-hidden size={16} strokeWidth={1.9} /> : <Headphones aria-hidden size={16} strokeWidth={1.9} />}
    </button>
  )
}

/** Under an answer: hear its words on their own. */
export function HearAnswer({ id, who }: { id: string; who: string }) {
  const listening = useListening()
  if (!listening?.reader.supported) return null
  const { reader, recording } = listening
  const here = reader.current === id
  const label = recording ? WHILE_RECORDING : here ? `Stop hearing ${who}'s words` : `Hear ${who}'s words`
  return (
    <button
      type="button"
      className="miadi-press"
      style={{ ...SQUARE, height: 34, width: 34, ...(here ? { borderColor: PALETTE.accent } : {}) }}
      aria-label={label}
      title={label}
      disabled={recording}
      onClick={() => (here ? reader.stop() : listening.start(id))}
    >
      {here ? <X aria-hidden size={15} strokeWidth={1.9} /> : <Volume2 aria-hidden size={15} strokeWidth={1.9} />}
    </button>
  )
}

/** At the bottom of the screen while a voice reads: where it is, and previous, pause, next, stop. */
function Player() {
  const listening = useListening()
  if (!listening) return null
  const { reader, parts, read, recording, following } = listening
  const part = parts.find((p) => p.id === reader.current)
  const index = part && !part.alone ? read.findIndex((p) => p.id === part.id) : -1
  const reading = reader.state === "reading"
  const where = recording ? "paused: you are recording" : index >= 0 ? `part ${index + 1} of ${read.length}` : part?.alone ? "an answer" : ""
  const state = reading || recording ? "" : " · paused"
  return (
    <div role="region" aria-label="Listening" style={{ bottom: 0, left: 0, padding: "0 14px calc(10px + env(safe-area-inset-bottom))", position: "fixed", right: 0, zIndex: 40 }}>
      <div style={{ alignItems: "center", background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, boxShadow: "0 -6px 24px rgba(0,0,0,.45)", boxSizing: "border-box", display: "flex", gap: 8, margin: "0 auto", maxWidth: 732, padding: "6px 6px 6px 10px" }}>
        {reading ? (
          <CircleDot aria-label="reading" size={17} strokeWidth={1.9} style={{ ...ICON, color: LIVE }} />
        ) : (
          <CirclePause aria-label="paused" size={17} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        )}
        <button
          type="button"
          className="miadi-press"
          onClick={listening.follow}
          aria-label={`Go to the part being read: ${where}${state}, ${part?.title ?? ""}`}
          title="Go to the part being read"
          style={{ alignItems: "center", border: 0, borderRadius: 8, color: PALETTE.text, display: "flex", flex: "1 1 auto", gap: 6, minHeight: 40, minWidth: 0, padding: "0 4px", textAlign: "left" }}
        >
          <span style={{ display: "grid", flex: "1 1 auto", minWidth: 0 }}>
            <span style={{ color: "#959595", fontFamily: FONT_MONO, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {where}
              {state}
            </span>
            <span style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{part?.title ?? ""}</span>
          </span>
          {!following && <ArrowDownToLine aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />}
        </button>
        <span style={{ display: "flex", flex: "0 0 auto", gap: 4 }}>
          {!part?.alone && (
            <button type="button" className="miadi-press" style={SQUARE} disabled={recording} aria-label="The start of this part, or the part before" title="The start of this part, or the part before" onClick={listening.previous}>
              <SkipBack aria-hidden size={16} strokeWidth={1.9} />
            </button>
          )}
          <button
            type="button"
            className="miadi-press"
            style={{ ...SQUARE, borderColor: PALETTE.accent }}
            disabled={recording}
            aria-label={recording ? WHILE_RECORDING : reading ? "Pause" : "Resume"}
            title={recording ? WHILE_RECORDING : reading ? "Pause" : "Resume"}
            onClick={reading ? reader.pause : listening.resume}
          >
            {reading ? <Pause aria-hidden size={16} strokeWidth={1.9} /> : <Play aria-hidden size={16} strokeWidth={1.9} />}
          </button>
          {!part?.alone && (
            <button type="button" className="miadi-press" style={SQUARE} disabled={recording} aria-label="The next part" title="The next part" onClick={listening.next}>
              <SkipForward aria-hidden size={16} strokeWidth={1.9} />
            </button>
          )}
          <button type="button" className="miadi-press" style={SQUARE} aria-label="Stop listening" title="Stop listening" onClick={reader.stop}>
            <X aria-hidden size={16} strokeWidth={1.9} />
          </button>
        </span>
      </div>
    </div>
  )
}
