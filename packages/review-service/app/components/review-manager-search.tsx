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
      <form method="get" action="/review/manage" role="search" className="flex gap-2">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search by keyword or review ID…"
            aria-label="Search reviews by keyword or review ID"
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-base sm:text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Search className="size-4" aria-hidden="true" />
          Search
        </button>
        {active && (
          <Link
            href="/review/manage"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-muted"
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
