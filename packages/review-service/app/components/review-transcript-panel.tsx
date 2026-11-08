"use client"

import { Check, Copy, Download, Loader2, RefreshCw } from "lucide-react"
import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { fetchReviewTranscript } from "@/app/review/manage/actions"
import { showReviewToast } from "@/components/review-save-toast"
import { cn } from "@/lib/utils"
import { transcriptLabels, type SpeakerNames } from "@/lib/transcript-parser"
import { saveSpeakerNames } from "@/app/review/manage/workflow-actions"

type ReviewTranscriptPanelProps = {
  initialSpeakers?: SpeakerNames | null
  reviewId: string
  active: boolean
  onSelectEdit: () => void
  onSelectTranscript: () => void
  initialTranscript: string | null
  initialSource: string | null
  onTranscriptSaved?: () => void
}

const tabClass =
  "inline-flex min-h-9 items-center gap-1.5 border-b-2 px-3 font-mono text-xs uppercase tracking-widest outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"

export function ReviewTranscriptPanel({
  initialSpeakers,
  reviewId,
  active,
  onSelectEdit,
  onSelectTranscript,
  initialTranscript,
  initialSource,
  onTranscriptSaved,
}: ReviewTranscriptPanelProps) {
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initialSpeakers ?? {}).map(([label, value]) => [label, value.name])))
  const [savingNames, startSavingNames] = useTransition()
  const [transcript, setTranscript] = useState(initialTranscript)
  const [source, setSource] = useState(initialSource)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [isTranscribing, startTranscribing] = useTransition()

  function requestTranscript(overwrite = false) {
    if (isTranscribing) return
    setError(null)
    startTranscribing(async () => {
      try {
        const result = await fetchReviewTranscript(reviewId, overwrite)
        if (result.ok) {
          setTranscript(result.transcript)
          setSource(result.source)
          onTranscriptSaved?.()
          showReviewToast("success", "Transcript saved")
        } else {
          setError(result.error)
        }
      } catch {
        setError("Transcription timed out or the connection dropped. Try again.")
      }
    })
  }

  function selectTranscript() {
    onSelectTranscript()
    if (!transcript) requestTranscript()
  }

  async function copyTranscript() {
    if (!transcript) return
    await navigator.clipboard.writeText(transcript)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <div role="tablist" aria-label="Review content" className="-mb-2 flex items-end border-b border-border">
        <button
          id="review-tab-edit"
          type="button"
          role="tab"
          aria-selected={!active}
          aria-controls="review-tabpanel-edit"
          onClick={onSelectEdit}
          className={cn(
            tabClass,
            !active
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          Edit
        </button>
        <button
          id="review-tab-transcript"
          type="button"
          role="tab"
          aria-selected={active}
          aria-controls="review-tabpanel-transcript"
          onClick={selectTranscript}
          title={transcript ? "Show transcript" : "Fetch the transcript from the video"}
          className={cn(
            tabClass,
            active
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {isTranscribing ? (
            <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          ) : !transcript ? (
            <Download aria-hidden="true" className="size-3.5" />
          ) : null}
          Transcript
          {!transcript && !isTranscribing && <span className="sr-only">(not fetched yet)</span>}
        </button>
      </div>

      <div
          id="review-tabpanel-transcript"
          role="tabpanel"
          aria-labelledby="review-tab-transcript"
          aria-busy={isTranscribing}
          hidden={!active}
          className="flex flex-col gap-3"
        >
          {transcript ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs text-muted-foreground">
                  {transcript.length.toLocaleString()} chars
                  {source ? ` · ${source}` : ""}
                </p>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={copyTranscript}>
                    {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isTranscribing}
                    onClick={() => {
                      if (window.confirm("Re-transcribe from the video and replace the stored transcript?")) {
                        requestTranscript(true)
                      }
                    }}
                  >
                    {isTranscribing ? (
                      <Loader2 data-icon="inline-start" className="animate-spin" />
                    ) : (
                      <RefreshCw data-icon="inline-start" />
                    )}
                    Regenerate
                  </Button>
                </div>
              </div>
              {transcriptLabels(transcript).length > 0 && <details className="rounded-lg border border-border p-3">
                <summary className="min-h-11 cursor-pointer py-2">Name speakers</summary>
                <div className="flex flex-col gap-3">
                  {transcriptLabels(transcript).map((label) => <label key={label} className="flex flex-col gap-1 text-sm">{label}<input value={names[label] ?? ""} onChange={(event) => setNames((previous) => ({ ...previous, [label]: event.target.value }))} maxLength={60} className="min-h-11 rounded-md border border-border bg-background px-3 text-base" /></label>)}
                  <button type="button" disabled={savingNames} className="min-h-11 rounded-md border border-border px-3" onClick={() => startSavingNames(async () => {
                    const form = new FormData()
                    form.set("id", reviewId)
                    for (const label of transcriptLabels(transcript)) form.set(`speaker:${label}`, names[label] ?? "")
                    try { await saveSpeakerNames(form); showReviewToast("success", "Speaker names saved") }
                    catch (error) { showReviewToast("error", error instanceof Error ? error.message : "Could not save names") }
                  })}>Save names</button>
                </div>
              </details>}
              <pre className="h-[560px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-4 font-sans text-sm leading-relaxed text-foreground">
                {transcript}
              </pre>
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center">
              {isTranscribing ? (
                <>
                  <Loader2 aria-hidden="true" className="size-6 animate-spin text-primary" />
                  <p className="font-serif text-lg text-foreground">Gemini is watching the video…</p>
                  <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                    Long videos can take a few minutes. You can switch back to Edit and keep
                    working; the transcript appears here when it&apos;s ready.
                  </p>
                </>
              ) : error ? (
                <>
                  <p className="font-serif text-lg text-foreground">Transcript not available</p>
                  <p role="alert" className="max-w-md text-sm leading-relaxed text-destructive">
                    {error}
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={() => requestTranscript()}>
                    <RefreshCw data-icon="inline-start" />
                    Try again
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" onClick={() => requestTranscript()}>
                  <Download data-icon="inline-start" />
                  Fetch transcript
                </Button>
              )}
            </div>
          )}
        </div>
    </>
  )
}
