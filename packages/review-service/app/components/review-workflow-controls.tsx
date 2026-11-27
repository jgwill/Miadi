"use client"
import { startTransition, useActionState, useState, type FormEvent } from "react"
import type { ReviewRow } from "@/lib/db"
import type { KindSaveResult, ReviewKind } from "@/lib/workflow"
import { cn } from "@/lib/utils"

export type ReviewFormAction = (form: FormData) => Promise<void>
const button = "min-h-11 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"

export function ReviewKindControl({ review, kinds, action }: { review: ReviewRow; kinds: ReviewKind[]; action: (form: FormData) => Promise<KindSaveResult> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [edited, setEdited] = useState(false)
  const [result, formAction, saving] = useActionState<KindSaveResult | null, FormData>(async (_, form) => {
    setEdited(false)
    try {
      const saved = await action(form)
      if (saved.ok) setDraft(null)
      return saved
    } catch {
      return { ok: false, message: "Could not confirm the save. Try again, or sign in again if your session expired." }
    }
  }, null)

  const savedKind = review.kind ?? ""
  const selectedKind = draft ?? savedKind
  const changed = selectedKind !== savedKind
  const locked = review.workflow_version != null
  const feedback = edited ? null : result
  const suggestion = kinds.find((item) => item.kind === review.kind_suggestion)
  const labelFor = (kind: string | null) => kind ? kinds.find((item) => item.kind === kind)?.label ?? kind : "None"
  const selectId = `kind-${review.id}`
  const statusId = `${selectId}-status`
  const status = saving ? `Saving kind: ${labelFor(selectedKind)}…`
    : feedback?.ok === false ? feedback.message
    : locked ? "Withdraw the workflow before changing the kind."
    : changed ? "Unsaved change. Select Save kind to apply it."
    : feedback?.ok ? `Kind saved: ${labelFor(feedback.kind)}.`
    : `Saved kind: ${labelFor(savedKind)}.`

  function chooseKind(value: string) {
    setDraft(value === savedKind ? null : value)
    setEdited(true)
  }

  function submitKind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || saving || !changed) return
    // Avoid React's automatic form reset so a rejected save leaves the selection intact.
    const form = new FormData(event.currentTarget)
    form.set("kind", selectedKind)
    startTransition(() => formAction(form))
  }

  return <form onSubmit={submitKind} className="flex flex-col gap-2 rounded-lg border border-border p-3">
    <input type="hidden" name="id" value={review.id} />
    <label htmlFor={selectId} className="text-sm font-medium">Kind</label>
    <div className="flex gap-2">
      <select id={selectId} name="kind" value={selectedKind} onChange={(event) => chooseKind(event.target.value)} aria-describedby={statusId} disabled={locked || saving} className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-base">
        <option value="">None</option>
        {selectedKind && !kinds.some((item) => item.kind === selectedKind) && <option value={selectedKind}>{selectedKind}</option>}
        {kinds.map((kind) => <option key={kind.kind} value={kind.kind}>{kind.label}</option>)}
      </select>
      <button type="submit" className="min-h-11 shrink-0 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground enabled:hover:bg-primary/90 disabled:opacity-60" disabled={locked || saving || !changed}>
        {saving ? "Saving…" : feedback?.ok && !changed && !locked ? "Saved" : "Save kind"}
      </button>
    </div>
    {selectedKind && <p className="text-sm text-muted-foreground">{kinds.find((item) => item.kind === selectedKind)?.description}</p>}
    <p id={statusId} role="status" className={cn("min-h-5 text-sm", !saving && feedback?.ok === false ? "font-medium text-destructive" : changed || feedback?.ok ? "font-medium text-foreground" : "text-muted-foreground")}>
      {status}
    </p>
    {suggestion && <div className="text-sm">
      {savedKind === suggestion.kind ? <p>Saved as suggested by {review.kind_suggestion_by}</p> : <>
        <p>Suggested: {suggestion.label} · by {review.kind_suggestion_by}, {review.kind_suggestion_confidence?.toFixed(2)} · {review.kind_suggestion_at ? new Date(review.kind_suggestion_at).toISOString().slice(0, 16).replace("T", " ") + " UTC" : ""}</p>
        <button type="button" disabled={locked || saving} className={button} onClick={() => chooseKind(suggestion.kind)}>Use suggestion</button>
      </>}
    </div>}
  </form>
}
export function ReviewWorkflowControl({ review, action }: { review: ReviewRow; action: ReviewFormAction }) {
  if (!review.kind || review.kind === "deep-diver") return null
  const pending = review.workflow_version != null
  const status = review.workflow_status ?? ""
  const failedWithdraw = status.startsWith("withdraw ·")
  const version = review.workflow_version ?? review.latest_version
  let line = status ? status.startsWith("not sent") ? `v${version} · ${status}` : `v${version} · not sent (${status})` : "No workflow requested yet."
  if (status === "queued") line = `v${version} sent by ${review.workflow_requested_by} · queued at the factory`
  if (status === "updated") line = `v${version} sent again · the factory updated its waiting brief`
  if (status === "already-queued") line = `v${version} · the factory already had this version`
  if (status === "cancelled") line = "Withdrawn · the factory removed its brief before delivery"
  if (status === "not-pending") line = "Withdrawn · the factory had no waiting brief: it was delivered, so the work may already have started, or it was never queued"
  if (failedWithdraw) line = `Withdraw not delivered (${status.slice(11)}) · still pending at v${version}`
  return <section className="flex flex-col gap-2 rounded-lg border border-border p-3" aria-label="Workflow">
    <form action={action}>
      <input type="hidden" name="id" value={review.id} />
      <button name="start" value={pending ? "false" : "true"} className={button}>{pending ? failedWithdraw ? "Send withdraw again" : "Withdraw" : status && !["cancelled", "not-pending"].includes(status) ? "Send again" : "Start workflow"}</button>
    </form>
    {pending && review.latest_version > version && <form action={action}>
      <input type="hidden" name="id" value={review.id} /><input type="hidden" name="start" value="true" /><input type="hidden" name="version" value={review.latest_version} />
      <button className={button}>v{review.latest_version} is newer: send v{review.latest_version}</button>
    </form>}
    <p role="status" className="text-sm text-muted-foreground">{line}</p>
  </section>
}
