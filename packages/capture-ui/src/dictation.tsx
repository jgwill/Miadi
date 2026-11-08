/**
 * Dictation: record in the browser, hand the take to a transcriber the host
 * passes, and receive the text. The take is never kept here; the host decides
 * what the text becomes (a turn to read before speaking, a question, an
 * instruction sent the moment the person presses Stop).
 *
 * Headless like the record button: `useDictation` owns the state, and
 * `DictationButton` is one `<button>` with `capture-dictation-button` and
 * `data-dictation-state` for a host to restyle. No URL or token lives here:
 * the transcriber is the host's.
 */

import { useCallback, useEffect, useRef, useState } from "react"

export type DictationState = "idle" | "recording" | "transcribing"

export interface Transcript {
  text: string
  /** The language the transcriber heard, when it says. */
  language?: string
}

/** The host's door: the recording in, the text out. Throw with a readable message on failure. */
export type Transcriber = (audio: Blob) => Promise<Transcript>

/** The part of MediaRecorder this hook uses, so a test or another runtime can pass its own. */
export interface RecorderLike {
  readonly mimeType: string
  ondataavailable: ((event: { data: Blob }) => void) | null
  onstop: (() => void) | null
  start(timeslice?: number): void
  stop(): void
}

export interface UseDictationOptions {
  transcribe: Transcriber
  /** Called with the text once the take is transcribed. A text with only whitespace is not passed. */
  onText?: (transcript: Transcript) => void | Promise<void>
  /** A take stops by itself after this many seconds. Default 300. */
  maxSeconds?: number
  /** Defaults to `navigator.mediaDevices`. */
  mediaDevices?: Pick<MediaDevices, "getUserMedia">
  /** Defaults to `new MediaRecorder(stream)`. */
  recorder?: (stream: MediaStream) => RecorderLike
}

export interface Dictation {
  state: DictationState
  /** Seconds since recording started; 0 when idle. */
  elapsed: number
  /** Why the last take produced no text, in words a person can act on. */
  error: string | null
  /** The last text received. */
  last: Transcript | null
  /** Whether this browser can record at all. */
  supported: boolean
  start(): Promise<void>
  /** Stop recording and transcribe what was said. */
  stop(): void
  /** Stop recording and drop the take. */
  cancel(): void
  toggle(): void
}

function defaultDevices(): Pick<MediaDevices, "getUserMedia"> | undefined {
  return typeof navigator !== "undefined" ? navigator.mediaDevices : undefined
}

function defaultRecorder(stream: MediaStream): RecorderLike {
  return new MediaRecorder(stream) as unknown as RecorderLike
}

export function useDictation(options: UseDictationOptions): Dictation {
  const [state, setState] = useState<DictationState>("idle")
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [last, setLast] = useState<Transcript | null>(null)
  const latest = useRef(options)
  latest.current = options
  const session = useRef<{ recorder: RecorderLike; stream: MediaStream; chunks: Blob[]; keep: boolean; timer: ReturnType<typeof setInterval> } | null>(null)
  const mounted = useRef(true)
  useEffect(() => () => {
    mounted.current = false
    const s = session.current
    if (s) {
      s.keep = false
      clearInterval(s.timer)
      try { s.recorder.stop() } catch {}
      s.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // Known only in the browser, after mount: the server and the first client
  // render both say false, so a page that renders the button never mismatches.
  const [supported, setSupported] = useState(false)
  useEffect(() => {
    const devices = latest.current.mediaDevices ?? defaultDevices()
    setSupported(!!devices?.getUserMedia && (!!latest.current.recorder || typeof MediaRecorder !== "undefined"))
  }, [])

  const finish = useCallback(async (audio: Blob) => {
    if (mounted.current) setState("transcribing")
    try {
      const out = await latest.current.transcribe(audio)
      if (!mounted.current) return
      setState("idle")
      if (!out.text.trim()) {
        setError("Nothing was heard in that take. Try again closer to the microphone.")
        return
      }
      setLast(out)
      await latest.current.onText?.(out)
    } catch (err) {
      if (!mounted.current) return
      setState("idle")
      setError(err instanceof Error && err.message ? err.message : "The take could not be transcribed. Type it instead.")
    }
  }, [])

  const stopWith = useCallback((keep: boolean) => {
    const s = session.current
    if (!s) return
    s.keep = keep
    clearInterval(s.timer)
    try { s.recorder.stop() } catch { s.recorder.onstop?.() }
  }, [])

  const start = useCallback(async () => {
    if (session.current) return
    setError(null)
    const media = latest.current.mediaDevices ?? defaultDevices()
    if (!media?.getUserMedia) {
      setError("This browser cannot record. Type it instead.")
      return
    }
    let stream: MediaStream
    try {
      stream = await media.getUserMedia({ audio: true })
    } catch {
      setError("The microphone is not available here. Allow it in the browser, or type it instead.")
      return
    }
    const recorder = (latest.current.recorder ?? defaultRecorder)(stream)
    const chunks: Blob[] = []
    const startedAt = Date.now()
    const max = latest.current.maxSeconds ?? 300
    const timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000)
      if (mounted.current) setElapsed(seconds)
      if (seconds >= max) stopWith(true)
    }, 250)
    const current = { recorder, stream, chunks, keep: true, timer }
    session.current = current
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
    recorder.onstop = () => {
      clearInterval(timer)
      stream.getTracks().forEach((t) => t.stop())
      session.current = null
      if (mounted.current) setElapsed(0)
      if (!current.keep) {
        if (mounted.current) setState("idle")
        return
      }
      const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" })
      if (audio.size === 0) {
        if (mounted.current) {
          setState("idle")
          setError("The take was empty. Try again.")
        }
        return
      }
      void finish(audio)
    }
    recorder.start()
    setElapsed(0)
    setState("recording")
  }, [finish, stopWith])

  const stop = useCallback(() => stopWith(true), [stopWith])
  const cancel = useCallback(() => stopWith(false), [stopWith])
  const toggle = useCallback(() => {
    if (session.current) stopWith(true)
    else if (state === "idle") void start()
  }, [start, state, stopWith])

  return { state, elapsed, error, last, supported, start, stop, cancel, toggle }
}

export interface DictationButtonLabels {
  /** Idle copy. Default "Record". */
  record?: string
  /** Recording copy. Default "Stop". */
  stop?: string
  /** While the take is transcribed. Default "Transcribing…". */
  transcribing?: string
}

export interface DictationButtonProps {
  dictation: Dictation
  labels?: DictationButtonLabels
  className?: string
  disabled?: boolean
  /** Show the seconds recorded after the Stop label. Default true. */
  showElapsed?: boolean
}

/** One button: Record starts, Stop stops and transcribes, and it waits while the text is made. */
export function DictationButton({ dictation, labels, className, disabled, showElapsed = true }: DictationButtonProps) {
  const { state, elapsed } = dictation
  const label =
    state === "recording"
      ? `${labels?.stop ?? "Stop"}${showElapsed ? ` ${formatClock(elapsed)}` : ""}`
      : state === "transcribing"
        ? (labels?.transcribing ?? "Transcribing…")
        : (labels?.record ?? "Record")
  return (
    <button
      type="button"
      className={className ?? "capture-dictation-button"}
      data-dictation-state={state}
      aria-pressed={state === "recording"}
      aria-busy={state === "transcribing"}
      disabled={disabled || state === "transcribing" || !dictation.supported}
      onClick={dictation.toggle}
    >
      {label}
    </button>
  )
}

/** "0:07", "1:42". */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}
