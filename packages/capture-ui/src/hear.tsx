/**
 * Hear: read a text aloud with the browser's own voice (speechSynthesis), in
 * the language of the text. Nothing leaves the browser and nothing is paid
 * for; a host with recorded voices plays those instead.
 *
 * `useSpeech` owns the state; `HearButton` is one `<button>` with
 * `capture-hear-button` and `data-hear-state` for a host to restyle.
 * `useReadAloud` reads a document part after part, a sentence at a time, and
 * says which part it is in, so a host can mark it and offer pause, next and stop.
 */

import { useCallback, useEffect, useRef, useState } from "react"

const FRENCH = /\b(le|la|les|des|une|est|et|que|qui|dans|pour|pas|sur|avec|nous|vous|ce|cette|du|au|aux|mais|où)\b|[éèêàùçô]/giu
const ENGLISH = /\b(the|and|is|are|that|which|in|for|not|on|with|we|you|this|of|to|but|where|what)\b/giu

/** "fr" or "en", by which language's common words the text holds more of. */
export function guessLanguage(text: string): "fr" | "en" {
  const fr = text.match(FRENCH)?.length ?? 0
  const en = text.match(ENGLISH)?.length ?? 0
  return fr > en ? "fr" : "en"
}

/** Markdown read aloud: links read as their words, marks and code fences dropped, a table's cells read one after another. */
export function speakable(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{0,}:?\s*$/gm, " ")
    .replace(/^\s*\|(.*)\|\s*$/gm, (_, cells: string) => `${cells.split("|").map((c) => c.trim()).filter(Boolean).join(", ")}.`)
    .replace(/^#{1,6}\s+(.+?)\s*$/gm, (_, heading: string) => (/[.!?:]$/.test(heading) ? heading : `${heading}.`))
    .replace(/\s+·\s+/g, ", ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "a link")
    .replace(/[*_`#>|~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export type SpeechState = "idle" | "speaking"

export interface Speech {
  state: SpeechState
  supported: boolean
  speak(text: string, options?: { lang?: string }): void
  stop(): void
}

export interface UseSpeechOptions {
  /** Defaults to `window.speechSynthesis`. */
  synth?: Pick<SpeechSynthesis, "speak" | "cancel" | "getVoices">
  /** Defaults to `new SpeechSynthesisUtterance(text)`. */
  utterance?: (text: string) => SpeechSynthesisUtterance
}

export function useSpeech(options: UseSpeechOptions = {}): Speech {
  const synth = options.synth ?? (typeof window !== "undefined" ? window.speechSynthesis : undefined)
  const make = options.utterance ?? (typeof SpeechSynthesisUtterance !== "undefined" ? (t: string) => new SpeechSynthesisUtterance(t) : undefined)
  const [state, setState] = useState<SpeechState>("idle")
  // Known only after mount, so the server's markup and the first client render agree.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(() => () => {
    if (current.current) synth?.cancel()
  }, [synth])

  const stop = useCallback(() => {
    current.current = null
    synth?.cancel()
    setState("idle")
  }, [synth])

  const speak = useCallback((text: string, opts: { lang?: string } = {}) => {
    if (!synth || !make) return
    const words = speakable(text)
    if (!words) return
    synth.cancel()
    const u = make(words)
    const lang = opts.lang ?? guessLanguage(words)
    u.lang = lang === "fr" ? "fr-FR" : lang === "en" ? "en-US" : lang
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()))
    if (voice) u.voice = voice
    u.onend = () => { if (current.current === u) { current.current = null; setState("idle") } }
    u.onerror = u.onend
    current.current = u
    setState("speaking")
    synth.speak(u)
  }, [synth, make])

  return { state, supported: mounted && !!synth && !!make, speak, stop }
}

export interface HearButtonProps {
  speech: Speech
  text: string
  lang?: string
  labels?: { hear?: string; stop?: string }
  className?: string
}

/** Hear starts reading `text`; pressed again it stops. Hidden when the browser has no voice. */
export function HearButton({ speech, text, lang, labels, className }: HearButtonProps) {
  if (!speech.supported) return null
  const speaking = speech.state === "speaking"
  return (
    <button
      type="button"
      className={className ?? "capture-hear-button"}
      data-hear-state={speech.state}
      aria-pressed={speaking}
      disabled={!text.trim()}
      onClick={() => (speaking ? speech.stop() : speech.speak(text, lang ? { lang } : {}))}
    >
      {speaking ? (labels?.stop ?? "Stop") : (labels?.hear ?? "Hear")}
    </button>
  )
}

/**
 * A text cut where a voice can pause: sentences, joined while they fit in `max` characters, and a
 * longer one cut at a comma or a space. Browsers stop a long utterance short, so no piece is longer.
 */
export function sentencesOf(text: string, max = 220): string[] {
  const words = speakable(text)
  if (!words) return []
  const pieces: string[] = []
  for (const sentence of words.split(/(?<=[.!?…;])\s+/)) {
    let rest = sentence.trim()
    while (rest.length > max) {
      const comma = rest.lastIndexOf(", ", max)
      const space = rest.lastIndexOf(" ", max)
      const at = comma > max / 2 ? comma + 1 : space > max / 3 ? space : max
      pieces.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (rest) pieces.push(rest)
  }
  const joined: string[] = []
  for (const piece of pieces) {
    const last = joined.at(-1)
    if (last !== undefined && last.length + 1 + piece.length <= max) joined[joined.length - 1] = `${last} ${piece}`
    else joined.push(piece)
  }
  return joined
}

export interface ReadAloudPart {
  id: string
  text: string
  /** Read only when asked for by its id, and passed over when reading goes from one part to the next (an answer under a part). */
  alone?: boolean
}

export type ReadAloudState = "idle" | "reading" | "paused"

export interface ReadAloud {
  state: ReadAloudState
  supported: boolean
  /** The id of the part being read, or paused in. Null when idle. */
  current: string | null
  /** Read from the part `id` (the first part when omitted) to the last. A part marked `alone` is read by itself. */
  start(id?: string): void
  /** Stop the voice where it is. `resume` reads again from the start of that sentence. */
  pause(): void
  resume(): void
  /** The next part. */
  next(): void
  /** The start of this part, or the part before when this one has only begun. */
  previous(): void
  stop(): void
}

export interface UseReadAloudOptions extends UseSpeechOptions {
  /** The language of every part. Guessed per part when omitted. */
  lang?: string
  /** The longest piece given to the voice at once (`sentencesOf`). */
  max?: number
}

interface Position {
  part: number
  piece: number
  alone: boolean
}

/** Read a document aloud part after part with the browser's voice: one voice, one place in the text, for the whole page. */
export function useReadAloud(parts: ReadAloudPart[], options: UseReadAloudOptions = {}): ReadAloud {
  const synth = options.synth ?? (typeof window !== "undefined" ? window.speechSynthesis : undefined)
  const make = options.utterance ?? (typeof SpeechSynthesisUtterance !== "undefined" ? (t: string) => new SpeechSynthesisUtterance(t) : undefined)
  const { lang, max = 220 } = options
  const [state, setState] = useState<ReadAloudState>("idle")
  const [current, setCurrent] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const list = useRef(parts)
  list.current = parts
  const at = useRef<Position | null>(null)
  const voiced = useRef<SpeechSynthesisUtterance | null>(null)
  const read = useRef<() => void>(() => {})

  // The voice is told to be quiet only after the page stops listening to it, so its own end event is not taken for the end of a sentence.
  const quiet = useCallback(() => {
    voiced.current = null
    synth?.cancel()
  }, [synth])

  const finish = useCallback(() => {
    at.current = null
    voiced.current = null
    setCurrent(null)
    setState("idle")
  }, [])

  const nextPart = (from: number) => {
    let n = from + 1
    while (n < list.current.length && list.current[n]?.alone) n++
    return n
  }

  read.current = () => {
    if (!synth || !make) return finish()
    let pos = at.current
    while (pos && pos.part < list.current.length) {
      const part = list.current[pos.part]
      if (!part) break
      const pieces = sentencesOf(part.text, max)
      const piece = pieces[pos.piece]
      if (piece !== undefined) {
        const u = make(piece)
        const language = lang ?? guessLanguage(speakable(part.text))
        u.lang = language === "fr" ? "fr-FR" : language === "en" ? "en-US" : language
        const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(language.slice(0, 2).toLowerCase()))
        if (voice) u.voice = voice
        u.onend = () => {
          if (voiced.current !== u || !at.current) return
          at.current = { ...at.current, piece: at.current.piece + 1 }
          read.current()
        }
        // A voice that fails mid-sentence ends the reading rather than skipping on in silence.
        u.onerror = () => {
          if (voiced.current === u) finish()
        }
        voiced.current = u
        setCurrent(part.id)
        setState("reading")
        synth.speak(u)
        return
      }
      if (pos.alone) break
      pos = at.current = { part: nextPart(pos.part), piece: 0, alone: false }
    }
    finish()
  }

  useEffect(() => () => {
    if (voiced.current) {
      voiced.current = null
      synth?.cancel()
    }
  }, [synth])

  const start = useCallback((id?: string) => {
    const index = id === undefined ? list.current.findIndex((p) => !p.alone) : list.current.findIndex((p) => p.id === id)
    if (index < 0) return
    quiet()
    at.current = { part: index, piece: 0, alone: !!list.current[index]?.alone }
    read.current()
  }, [quiet])

  const pause = useCallback(() => {
    if (!at.current) return
    quiet()
    setState("paused")
  }, [quiet])

  const resume = useCallback(() => {
    if (!at.current) return
    quiet()
    read.current()
  }, [quiet])

  const next = useCallback(() => {
    const pos = at.current
    if (!pos) return
    quiet()
    if (pos.alone) return finish()
    at.current = { part: nextPart(pos.part), piece: 0, alone: false }
    read.current()
  }, [quiet, finish])

  const previous = useCallback(() => {
    const pos = at.current
    if (!pos) return
    quiet()
    if (pos.piece === 0 && !pos.alone) {
      let n = pos.part - 1
      while (n > 0 && list.current[n]?.alone) n--
      at.current = { part: Math.max(n, 0), piece: 0, alone: false }
    } else {
      at.current = { ...pos, piece: 0 }
    }
    read.current()
  }, [quiet])

  const stop = useCallback(() => {
    quiet()
    finish()
  }, [quiet, finish])

  return { state, supported: mounted && !!synth && !!make, current, start, pause, resume, next, previous, stop }
}
