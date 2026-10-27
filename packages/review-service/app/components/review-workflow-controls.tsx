"use client"
import { useRef } from "react"
import type { ReviewRow } from "@/lib/db"
import type { ReviewKind } from "@/lib/workflow"
export type ReviewFormAction = (form: FormData) => Promise<void>
const button = "min-h-11 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
export function ReviewKindControl({ review, kinds, fallback, action }: { review: ReviewRow; kinds: ReviewKind[]; fallback: boolean; action: ReviewFormAction }) {
  const select = useRef<HTMLSelectElement>(null)
  const pending = review.workflow_version != null
  const suggestion = kinds.find((item) => item.kind === review.kind_suggestion)
  return <form action={action} className="flex flex-col gap-2 rounded-lg border border-border p-3">
    <input type="hidden" name="id" value={review.id} />
    <label htmlFor={`kind-${review.id}`} className="text-sm font-medium">Kind</label>
    <div className="flex gap-2">
      <select key={review.kind ?? "none"} ref={select} id={`kind-${review.id}`} name="kind" defaultValue={review.kind ?? ""} disabled={pending} className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-base">
        <option value="">none</option>
        {kinds.map((kind) => <option key={kind.kind} value={kind.kind}>{kind.label}</option>)}
      </select>
      <button className={button} disabled={pending}>Save</button>
    </div>
    {pending && <p className="text-sm text-muted-foreground">Withdraw first to change the kind</p>}
    {kinds.map((kind) => <p key={kind.kind} className="text-xs text-muted-foreground"><strong>{kind.label}:</strong> {kind.description}</p>)}
    {fallback && <p className="text-sm text-muted-foreground">the factory did not answer; these are the kinds of 2026-10-26</p>}
    {suggestion && <div className="text-sm">
      {review.kind === suggestion.kind ? <p>Saved as suggested by {review.kind_suggestion_by}</p> : <>
        <p>Suggested: {suggestion.label} · by {review.kind_suggestion_by}, {review.kind_suggestion_confidence?.toFixed(2)} · {review.kind_suggestion_at ? new Date(review.kind_suggestion_at).toISOString().slice(0, 16).replace("T", " ") + " UTC" : ""}</p>
        <button type="button" disabled={pending} className={button} onClick={() => { if (select.current) select.current.value = suggestion.kind }}>Use suggestion</button>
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
