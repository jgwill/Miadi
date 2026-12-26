"use client"

import Link from "next/link"
import { Eye, FilePenLine, Trash2 } from "lucide-react"
import { deleteManagedReview } from "@/app/review/manage/actions"
import { cn } from "@/lib/utils"

type ReviewManagerListItemProps = {
  id: string
  title: string
  subtitle: string
  version: number
  type?: string | null
  active: boolean
  /** ISO string / Date of the review's last modification. Drives the shown time. */
  updatedAt?: string | Date | null
  /** Preserved in edit links so the active search stays applied after selecting. */
  searchQuery?: string
  searchMatch?: "video_id" | "id" | "keyword" | "semantic"
}

/** Compact "last modified" label, e.g. "just now", "5m ago", "3d ago". */
function formatModified(value?: string | Date | null): string {
  if (!value) return ""
  const then = new Date(value).getTime()
  if (Number.isNaN(then)) return ""
  const diff = Date.now() - then
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return "just now"
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`
  if (diff < day) return `${Math.floor(diff / hour)}h ago`
  if (diff < 30 * day) return `${Math.floor(diff / day)}d ago`
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function ReviewManagerListItem({
  id,
  title,
  subtitle,
  version,
  type,
  active,
  updatedAt,
  searchQuery,
  searchMatch,
}: ReviewManagerListItemProps) {
  const keepQuery = searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""
  const editHref = `/review/manage?selected=${id}${keepQuery}#editor`
  const modified = formatModified(updatedAt)
  return (
    <div
      className={cn(
        "flex items-stretch gap-1 rounded-lg border transition-colors",
        active
          ? "border-primary bg-primary/10"
          : "border-border bg-card hover:bg-muted",
      )}
    >
      <Link
        href={editHref}
        aria-label={`Edit ${title}`}
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-center px-4 py-3",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <span className="block truncate font-serif text-sm font-semibold">
          {title}
        </span>
        {type && <span className="mt-1 w-fit rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{type}</span>}
        <span className="mt-1 block truncate font-mono text-xs">{subtitle}</span>
        {searchMatch === "video_id" && (
          <span className="mt-1 w-fit rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
            Video ID match
          </span>
        )}
        <span className="mt-1 flex items-center gap-2 font-mono text-xs">
          <span>v{version}</span>
          {modified && (
            <>
              <span aria-hidden="true" className="opacity-40">
                •
              </span>
              <span
                suppressHydrationWarning
                className={cn(active ? "text-foreground/80" : "opacity-80")}
              >
                {`modified ${modified}`}
              </span>
            </>
          )}
        </span>
      </Link>

      <div className="flex shrink-0 items-center gap-0.5 pr-1.5">
        <Link
          href={`/review/${id}`}
          target="_blank"
          aria-label={`View ${title} in a new tab`}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
        >
          <Eye className="size-5" aria-hidden="true" />
        </Link>
        <Link
          href={editHref}
          aria-label={`Edit ${title}`}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
        >
          <FilePenLine className="size-5" aria-hidden="true" />
        </Link>
        <form
          action={deleteManagedReview}
          onSubmit={(event) => {
            if (
              !window.confirm(`Permanently delete "${title}" and all versions?`)
            ) {
              event.preventDefault()
            }
          }}
        >
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            aria-label={`Delete ${title}`}
            className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
          >
            <Trash2 className="size-5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  )
}
