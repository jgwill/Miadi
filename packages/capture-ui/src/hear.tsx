/**
 * Hear: read a text aloud with the browser's own voice (speechSynthesis), in
 * the language of the text. Nothing leaves the browser and nothing is paid
 * for; a host with recorded voices plays those instead.
 *
 * `useSpeech` owns the state; `HearButton` is one `<button>` with
 * `capture-hear-button` and `data-hear-state` for a host to restyle.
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

/** Markdown read aloud: links read as their words, marks and code fences dropped. */
export function speakable(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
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
