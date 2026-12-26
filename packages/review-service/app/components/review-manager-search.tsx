import Link from "next/link"
import { Search, X } from "lucide-react"

/**
 * Server-rendered search bar. Uses a plain GET form so it works without client
 * JS: submitting sets `?q=` and the manager reads it. A Clear link resets it.
 */
export function ReviewManagerSearch({
  query,
  resultCount,
}: {
  query: string
  resultCount: number
}) {
  const active = query.trim().length > 0
  return (
    <div className="flex flex-col gap-2">
      <form method="get" action="/review/manage" role="search" className="flex items-center rounded-lg border border-border bg-card focus-within:ring-2 focus-within:ring-ring">
        <div className="flex min-w-0 flex-1 items-center">
          <input
            type="search"
            name="q"
            defaultValue={query}
            enterKeyHint="search"
            placeholder="Search by keyword, video ID, or review ID…"
            aria-label="Search reviews by keyword, video ID, or review ID"
            className="h-11 w-full min-w-0 bg-transparent px-3 text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button
          type="submit"
          aria-label="Search reviews"
          title="Search reviews"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-muted"
        >
          <Search className="size-5" aria-hidden="true" />
        </button>
        {active && (
          <Link
            href="/review/manage"
            className="inline-flex h-11 items-center gap-1.5 rounded-r-lg border-l border-border px-3 text-sm text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden="true" />
            Clear
          </Link>
        )}
      </form>
      {active && (
        <p className="font-mono text-xs text-muted-foreground" aria-live="polite">
          {resultCount} {resultCount === 1 ? "match" : "matches"} for &ldquo;{query}&rdquo;
        </p>
      )}
    </div>
  )
}
