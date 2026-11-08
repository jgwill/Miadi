"use client"

import { useActionState, useEffect, useState } from "react"
import { useFormStatus } from "react-dom"
import type { ReviewRow } from "@/lib/db"

type DiverState = Pick<
  ReviewRow,
  | "diver_ready_version"
  | "diver_ready_at"
  | "diver_ready_by"
  | "diver_webhook_status"
>

type ActionFeedback = {
  ok: boolean
  message: string
  state?: DiverState
} | null

type Props = {
  id: string
  state: DiverState
  action: (
    previousState: ActionFeedback,
    formData: FormData,
  ) => ActionFeedback | Promise<ActionFeedback>
  noHolders?: boolean
  className?: string
}

function statusText(state: DiverState) {
  const version = state.diver_ready_version
  const status = state.diver_webhook_status
  if (!version) {
    if (status === "cancelled") return "Unmarked · the factory's brief was removed before delivery"
    if (status === "not-pending") return "Unmarked · the factory had no waiting brief (it was delivered or never queued)"
    return null
  }
  const prefix = `Ready since v${version}`
  if (status === "queued") {
    const date = state.diver_ready_at
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(state.diver_ready_at))
      : null
    return `${prefix}${state.diver_ready_by ? ` · marked by ${state.diver_ready_by}` : ""}${date ? `, ${date}` : ""} · queued at the factory`
  }
  if (status === "already-queued") return `${prefix} · the factory already had this version`
  if (status === "not configured") return `${prefix} · not sent: the factory webhook is not configured`
  if (status) return `${prefix} · not delivered (${status})`
  return prefix
}

function SaveButton({
  retry = false,
  disabled = false,
}: {
  retry?: boolean
  disabled?: boolean
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      name={retry ? "retry" : undefined}
      value={retry ? "true" : undefined}
      disabled={pending || disabled}
      className="min-h-11 rounded border border-current px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-45"
    >
      {pending ? "Sending…" : retry ? "Send again" : "Save change"}
    </button>
  )
}

export function DiverReadyControl({
  id,
  state,
  action,
  noHolders,
  className = "",
}: Props) {
  const [feedback, formAction, pending] = useActionState(action, null)
  const currentState = feedback?.state ?? state
  const savedReady = currentState.diver_ready_version != null
  const [ready, setReady] = useState(savedReady)
  const changed = ready !== savedReady

  useEffect(() => {
    if (feedback?.state) {
      setReady(feedback.state.diver_ready_version != null)
    }
  }, [feedback])

  const failed =
    currentState.diver_ready_version != null &&
    !!currentState.diver_webhook_status &&
    !["queued", "already-queued", "not configured"].includes(
      currentState.diver_webhook_status,
    )

  return (
    <div className={className}>
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ready" value="false" />
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="ready"
            value="true"
            checked={ready}
            onChange={(event) => setReady(event.target.checked)}
          />
          Ready for Deep Diver
        </label>
        <SaveButton disabled={!changed} />
        {failed ? <SaveButton retry /> : null}
      </form>

      <p
        role="status"
        aria-live="polite"
        className={`mt-2 rounded border px-3 py-2 text-sm font-medium ${feedback && !feedback.ok ? "border-destructive text-destructive" : "border-current text-foreground"}`}
      >
        {pending
          ? "Sending to the factory…"
          : changed
            ? ready
              ? "Not saved yet — press Save change to send it."
              : "Not saved yet — press Save change to remove it."
            : feedback?.message ??
              (savedReady
                ? `Saved · factory response: ${currentState.diver_webhook_status ?? "recorded"}`
                : "Saved · not ready for Deep Diver")}
      </p>

      {statusText(currentState) ? (
        <p className="mt-1 text-xs opacity-70">{statusText(currentState)}</p>
      ) : null}
      {noHolders ? (
        <p className="mt-1 text-xs opacity-70">
          No episode holds this review yet: the pass stops until one does.
        </p>
      ) : null}
    </div>
  )
}
