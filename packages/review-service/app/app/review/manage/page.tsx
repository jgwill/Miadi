import Link from "next/link"
import { BookOpen, CheckCircle2, FilePenLine } from "lucide-react"
import { ReviewManagerCreate } from "@/components/review-manager-create"
import { ReviewManagerEditor } from "@/components/review-manager-editor"
import { ReviewManagerListItem } from "@/components/review-manager-list-item"
import { ReviewManagerSearch } from "@/components/review-manager-search"
import { getLatestVersion, getReview, listReviews } from "@/lib/reviews-store"
import { searchReviews } from "@/lib/review-search"
import { requirePortalAuthorization } from "@/lib/portal-auth"

export const metadata = {
  title: "Review Manager | Miadi",
  description: "Private review management dashboard.",
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

export default async function ReviewManagePage({
  searchParams,
}: {
  searchParams: Promise<{
    selected?: string
    saved?: string
    unchanged?: string
    deleted?: string
    error?: string
    fullscreen?: string
    q?: string
  }>
}) {
  await requirePortalAuthorization()

  const query = await searchParams
  const searchTerm = (query.q ?? "").trim()

  const [reviews, hits] = await Promise.all([
    listReviews(100, 0),
    searchTerm ? searchReviews(searchTerm, { limit: 50 }) : Promise.resolve(null),
  ])

  // When a search is active, the sidebar shows the hits; otherwise the recent
  // list. Selection still resolves against the full store so a linked id opens
  // even if it is outside the current result set.
  const listItems = hits ?? reviews
  const requested = query.selected ? await getReview(query.selected) : null
  const selected = requested ?? listItems[0] ?? null
  const latest = selected ? await getLatestVersion(selected.id) : null

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-10">
        <header className="flex flex-col gap-3 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-primary">
              Private portal
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
              Review manager
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              View, edit, version, and remove stored reviews.
            </p>
          </div>
          <p className="font-mono text-sm text-muted-foreground">
            {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
          </p>
        </header>

        {(query.saved || query.unchanged || query.deleted || query.error) && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm"
          >
            <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
            {query.saved && `Saved as version ${query.saved}.`}
            {query.unchanged &&
              `No changes to save — still on version ${query.unchanged}.`}
            {query.deleted && `Review deleted with ${query.deleted} version(s).`}
            {query.error === "missing-video" &&
              "No YouTube link found in the first lines of the review. Add the video URL in the field above."}
            {query.error === "generation-failed" &&
              "Could not auto-generate the review (the model may be busy). Try again, or paste the Markdown manually."}
            {query.error &&
              query.error !== "missing-video" &&
              query.error !== "generation-failed" &&
              "The requested operation could not be completed."}
          </div>
        )}

        <ReviewManagerCreate />

        {reviews.length > 0 ? (
          <div className="flex flex-col gap-6">
            <ReviewManagerSearch query={searchTerm} resultCount={listItems.length} />
            <div className="flex flex-col gap-6 lg:flex-row">
            <aside className="flex w-full shrink-0 flex-col gap-2 lg:w-72">
              <h2 className="sr-only">
                {searchTerm ? "Search results" : "Stored reviews"}
              </h2>
              {listItems.length > 0 ? (
                listItems.map((review) => (
                  <ReviewManagerListItem
                    key={review.id}
                    id={review.id}
                    title={review.title ?? "Untitled review"}
                    subtitle={review.video_id ?? review.id}
                    version={review.latest_version}
                    active={review.id === selected?.id}
                    searchQuery={searchTerm || undefined}
                  />
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
                  No reviews match your search. Try a different keyword or review
                  ID.
                </p>
              )}
            </aside>

            {selected && latest ? (
              <ReviewManagerEditor
                key={`${selected.id}-${latest.version}`}
                id={selected.id}
                title={latest.title ?? selected.title ?? "Untitled review"}
                version={latest.version}
                markdown={latest.markdown}
                initialFullscreen={query.fullscreen === "1"}
              />
            ) : (
              <section className="flex min-h-64 min-w-0 flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 text-center">
                <BookOpen className="size-8 text-muted-foreground" aria-hidden="true" />
                <div>
                  <h2 className="font-serif text-xl font-semibold">Select a review</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    This review has no stored version content yet. Select another review or create a new one.
                  </p>
                </div>
              </section>
            )}
            </div>
          </div>
        ) : (
          <section className="flex min-h-96 flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-card text-center">
            <BookOpen className="size-8 text-muted-foreground" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-xl font-semibold">No reviews yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Create or import a review to manage it here.
              </p>
            </div>
            <Link className="inline-flex items-center gap-2 text-sm text-primary" href="/">
              <FilePenLine className="size-4" aria-hidden="true" />
              View API instructions
            </Link>
          </section>
        )}
      </div>
    </main>
  )
}
