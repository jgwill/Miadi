"use client"

// Record and Hear at the Author's Desk, in the desk's own look, over the same
// @miadi/capture-ui dictation and speech as the rest of the app
// (components/voice). Record posts to the desk's transcription door, so the
// desk's rule on who may record stays where it is. Ref: jgwill/Miadi#884.
import { useEffect } from "react"
import { DictationButton, HearButton, useDictation, useSpeech, type Transcript } from "@miadi/capture-ui"
import { transcribeAt } from "@/components/voice/voice"

const BASE = "min-h-10 rounded px-3 py-2 text-sm font-medium tabular-nums transition-colors sm:min-h-0 sm:py-1.5 disabled:opacity-40"
const GHOST = "border border-slate-700 text-slate-300 hover:border-slate-600 hover:text-white"
const PRIMARY = "bg-indigo-600 text-white hover:bg-indigo-500"
const LIVE = "data-[dictation-state=recording]:border data-[dictation-state=recording]:border-rose-500/70 data-[dictation-state=recording]:bg-rose-950/40 data-[dictation-state=recording]:text-rose-200"

export function DeskRecord({
  endpoint,
  onText,
  onBusy,
  labels,
  disabled,
  primary = false,
}: {
  endpoint: string
  onText: (t: Transcript) => void | Promise<void>
  /** Told when a take starts and when its text has arrived, so the desk holds buttons that would leave it. */
  onBusy?: (busy: boolean) => void
  labels?: { record?: string; stop?: string; transcribing?: string }
  disabled?: boolean
  primary?: boolean
}) {
  const dictation = useDictation({ transcribe: (audio) => transcribeAt(endpoint, audio), onText })
  const busy = dictation.state !== "idle"
  useEffect(() => { onBusy?.(busy) }, [busy, onBusy])
  if (!dictation.supported) return null
  return (
    <span className="inline-flex max-w-full flex-col items-start gap-1">
      <DictationButton dictation={dictation} labels={labels} disabled={disabled} className={`${BASE} ${primary ? PRIMARY : GHOST} ${LIVE}`} />
      {dictation.error && <span role="alert" className="text-xs text-rose-300">{dictation.error}</span>}
    </span>
  )
}

export function DeskHear({ text }: { text: string }) {
  const speech = useSpeech()
  return <HearButton speech={speech} text={text} className={`${BASE} ${GHOST}`} />
}
