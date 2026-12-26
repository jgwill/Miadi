import Link from "next/link"
import { BookOpen, FilePenLine } from "lucide-react"
import { ReviewManagerCreate } from "@/components/review-manager-create"
import { ReviewOwnerControls } from "@/components/review-owner-controls"
import { ReviewManagerEditor } from "@/components/review-manager-editor"
import { ReviewManagerListItem } from "@/components/review-manager-list-item"
import { ReviewManagerSearch } from "@/components/review-manager-search"
import { ReviewSaveToast } from "@/components/review-save-toast"
import { getLatestVersion, getReview, listReviews } from "@/lib/reviews-store"
import { searchReviews } from "@/lib/review-search"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { ensureDiverSchema } from "@/lib/diver"
import { ensureWorkflowSchema } from "@/lib/workflow"
import { typedInfo } from "@/lib/typed-review"
import { parseVideoId } from "@/lib/youtube"

export const metadata = {
  title: "Review Manager | Miadi",
  description: "Private review management dashboard.",
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"
// Server actions run under this page's limit; transcription can take minutes.
export const maxDuration = 300

export default async function ReviewManagePage({
  searchParams,
}: {
  searchParams: Promise<{
    selected?: string
    saved?: string
    unchanged?: string
    deleted?: string
    urlUpdated?: string
    error?: string
    fullscreen?: string
    q?: string
  }>
}) {
  await requirePortalAuthorization()
  await ensureDiverSchema()
  await ensureWorkflowSchema()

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
  const typed = typedInfo(latest?.data)

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-3 md:px-8 md:py-6">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-x-2">
            <h1 className="font-serif text-2xl font-semibold tracking-tight">Reviews</h1>
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">
              {reviews.length === 100 ? "100+" : reviews.length}<span className="sr-only"> stored reviews</span>
            </span>
          </div>
          <ReviewManagerCreate />
          {reviews.length > 0 && <div className="col-span-full">
            <ReviewManagerSearch query={searchTerm} resultCount={listItems.length} />
          </div>}
        </header>

        <ReviewSaveToast
          saved={query.saved}
          unchanged={query.unchanged}
          deleted={query.deleted}
          urlUpdated={query.urlUpdated}
          error={query.error}
        />

        {reviews.length > 0 ? (
          <div className="flex flex-col gap-6">
            <div className={`flex gap-6 lg:flex-row ${searchTerm && !query.selected ? "flex-col" : "flex-col-reverse"}`}>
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
                    subtitle={review.video_id ?? parseVideoId(review.video_url) ?? review.id}
                    version={review.latest_version}
                    type={review.review_type}
                    active={review.id === selected?.id}
                    updatedAt={review.updated_at}
                    searchQuery={searchTerm || undefined}
                    searchMatch={hits?.find((hit) => hit.id === review.id)?.matchedOn}
                  />
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
                  No reviews match your search. Try a different keyword or review
                  ID.
                </p>
              )}
            </aside>

        {selected ? (
          typed ? (
            <section className="flex min-h-64 min-w-0 flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card px-6 text-center">
              <h2 className="font-serif text-xl font-semibold">Factory-authored review</h2>
              <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
                This review is written by the factory from its subject. Edit it there.
              </p>
              {typed.edit_url && <a className="text-sm text-primary underline underline-offset-4" href={typed.edit_url} target="_blank" rel="noreferrer">Open the subject in the factory</a>}
            </section>
          ) : (
          <ReviewManagerEditor
            key={selected.id}
            id={selected.id}
            title={latest?.title ?? selected.title ?? "Untitled review"}
            version={latest?.version ?? 0}
            markdown={latest?.markdown ?? `# ${selected.title ?? "Untitled review"}\n\n> ${selected.video_url ?? ""}\n\n`}
                  videoUrl={selected.video_url ?? ""}
                  initialFullscreen={query.fullscreen === "1"}
                  initialTranscript={selected.transcript ?? null}
                  transcriptSource={selected.transcript_source ?? null}
                  diverState={selected}
              initialSpeakers={selected.transcript_speakers}
              controls={<ReviewOwnerControls review={selected} manage />}
              />
          )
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
