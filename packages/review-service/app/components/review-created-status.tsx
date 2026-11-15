import type { ReviewRow } from "@/lib/db"
import { resendCreatedEventFromPortal } from "@/app/review/[id]/actions"

export function ReviewCreatedStatus({ review }: { review: ReviewRow }) {
  const status = review.created_event_status
  const sent = status === "accepted" || status === "duplicate"
  const timestamp = review.created_event_at ? new Date(review.created_event_at) : null
  const date = timestamp && !Number.isNaN(timestamp.getTime())
    ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }).format(timestamp)
    : null
  const message = sent
    ? `Announced to the factory${date ? ` · ${date} UTC` : ""}`
    : status === "not configured"
      ? "Not announced: the factory webhook is not configured"
      : `Not announced (${status ?? "not yet sent"})`

  return (
    <div className="miadi-meta flex flex-wrap items-center gap-x-3 gap-y-2">
      <span>{message}</span>
      {!sent && status !== "not configured" ? (
        <form action={resendCreatedEventFromPortal}>
          <input type="hidden" name="id" value={review.id} />
          <button type="submit" className="cursor-pointer underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
            Send again
          </button>
        </form>
      ) : null}
    </div>
  )
}
