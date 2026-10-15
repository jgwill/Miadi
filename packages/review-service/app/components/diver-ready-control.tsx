"use client"

import { useRef } from "react"
import type { ReviewRow } from "@/lib/db"

type Props = {
  id: string
  state: Pick<ReviewRow, "diver_ready_version" | "diver_ready_at" | "diver_ready_by" | "diver_webhook_status">
  action: (formData: FormData) => void | Promise<void>
  noHolders?: boolean
  className?: string
}

function statusText(state: Props["state"]) {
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
      ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(state.diver_ready_at))
      : null
    return `${prefix}${state.diver_ready_by ? ` · marked by ${state.diver_ready_by}` : ""}${date ? `, ${date}` : ""} · queued at the factory`
  }
  if (status === "already-queued") return `${prefix} · the factory already had this version`
  if (status === "not configured") return `${prefix} · not sent: the factory webhook is not configured`
  if (status) return `${prefix} · not delivered (${status})`
  return prefix
}

export function DiverReadyControl({ id, state, action, noHolders, className = "" }: Props) {
  const formRef = useRef<HTMLFormElement>(null)
  const ready = state.diver_ready_version != null
  const failed = ready && !!state.diver_webhook_status && !["queued", "already-queued", "not configured"].includes(state.diver_webhook_status)

  return (
    <div className={className}>
      <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ready" value="false" />
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="ready"
            value="true"
            defaultChecked={ready}
            onChange={() => formRef.current?.requestSubmit()}
          />
          Ready for Deep Diver
        </label>
        <button type="submit" className="rounded border border-current px-2 py-1 text-xs">Save</button>
        {failed ? (
          <button type="submit" name="retry" value="true" className="rounded border border-current px-2 py-1 text-xs">
            Send again
          </button>
        ) : null}
      </form>
      {statusText(state) ? <p className="mt-1 text-xs opacity-70">{statusText(state)}</p> : null}
      {noHolders ? <p className="mt-1 text-xs opacity-70">No episode holds this review yet: the pass stops until one does.</p> : null}
    </div>
  )
}
