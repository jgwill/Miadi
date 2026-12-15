import { notFound, redirect } from "next/navigation"
import { cookies } from "next/headers"
import type { Metadata } from "next"
import ReactMarkdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  createRemoteResolver,
  prepareReferenceViews,
  referenceHolders,
  referenceUrlTransform,
} from "@miadi/reference-ui"
import { createReferenceLink } from "@miadi/reference-ui/react"
import "@miadi/reference-ui/styles.css"
import { getReview, getVersions } from "@/lib/reviews-store"
import { getDiverReview } from "@/lib/diver"
import { isValidPortalSession, PORTAL_SESSION_COOKIE } from "@/lib/portal-auth"
import { updateDiverFromPortal } from "./actions"
import { ensureReviewEventsSchema } from "@/lib/review-events"
import { ReviewCreatedStatus } from "@/components/review-created-status"
import { ReviewOwnerControls } from "@/components/review-owner-controls"
import { DiverReadyControl } from "@/components/diver-ready-control"
import { ReviewReaderToolbar } from "@/components/review-reader-toolbar"
import { OptionsDisclosure } from "@/components/ui/options-disclosure"
import { SlidersHorizontal } from "lucide-react"
import { transcriptProvenanceLine } from "@/lib/transcript-metadata"
import { stripMarkdownComments } from "@/lib/markdown-comments"
import { mayReadReview } from "@/lib/review-visibility"
import { typedInfo, withoutLeadingTitle } from "@/lib/typed-review"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MIADI_PUBLIC_URL = process.env.MIADI_PUBLIC_URL?.trim() || undefined
const referenceResolver = createRemoteResolver({
  origin: MIADI_PUBLIC_URL,
  timeoutMs: 3000,
  init: { next: { revalidate: 300 } },
})
const urlTransform = referenceUrlTransform(defaultUrlTransform)
const prepare = (markdown: string) =>
  prepareReferenceViews(stripMarkdownComments(markdown), referenceResolver, {
    base: MIADI_PUBLIC_URL,
    linkBare: true,
  })

// UUID guard: without a full valid id you cannot reach a review.
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Self-contained, e-reader-safe stylesheet. Uses only plain hex colors, system
// fonts, and simple block-flow layout — no oklch(), no CSS cascade layers, no
// flexbox gap, and no required JavaScript. This guarantees the reading page
// renders on old browser engines like Kobo/Kindle as well as modern ones.
//
// Light "paper" is the DEFAULT so e-ink readers (Kobo/Kindle) — which are
// reflective and often ignore prefers-color-scheme entirely — always get a
// readable white page. Dark is applied only when a device explicitly requests
// it via prefers-color-scheme: dark (e.g. a phone in dark mode). Print is white.
const READER_CSS = `
.miadi-reader {
  background: #fbfbf9;
  color: #1a1a1a;
  min-height: 100vh;
  margin: 0;
  padding: 0;
  font-family: Georgia, "Times New Roman", Times, serif;
  line-height: 1.65;
  -webkit-text-size-adjust: 100%;
}
.miadi-wrap {
  max-width: 40rem;
  margin: 0 auto;
  padding: 2rem 1.25rem 4rem;
}
.miadi-eyebrow {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.75rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #1d4e74;
  margin: 0 0 0.75rem;
}
.miadi-title {
  font-size: 1.9rem;
  line-height: 1.2;
  font-weight: 700;
  margin: 0 0 1rem;
  color: #111111;
}
.miadi-meta {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.75rem;
  color: #555555;
  margin: 0 0 1.25rem;
  padding: 0;
}
.miadi-meta span { color: #1a1a1a; }
.miadi-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 1.5rem;
}
.miadi-actions a,
.miadi-btn {
  display: inline-block;
  border: 1px solid #c9c7c0;
  background: #ffffff;
  color: #1d4e74;
  font-family: Georgia, serif;
  font-size: 0.95rem;
  text-decoration: none;
  min-height: 44px;
  padding: 0.55rem 0.9rem;
  margin: 0;
  border-radius: 4px;
  cursor: pointer;
}
.reader-tools {
  display: flex; align-items: center; gap: 2px;
  border-bottom: 1px solid #bfc1c4; padding-bottom: 0.35rem; margin: -0.8rem 0 1rem;
  color: #455566; font: 600 0.85rem/1.2 system-ui, sans-serif;
}
.reader-tools a, .reader-tools button {
  min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center;
  border-radius: 6px; color: inherit; cursor: pointer; text-decoration: none;
}
.reader-tools :is(a,button):hover { background: #e7ebee; }
.reader-tools :is(a,button):focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
.reader-tools .reader-edit { margin-inline-start: auto; gap: 0.4rem; padding: 0 0.75rem; color: #1d4e74; }
.reader-options { margin: 0 0 1rem; font-family: system-ui, sans-serif; }
@media (prefers-color-scheme: dark) {
  .reader-tools { color: #bbc4ce; border-color: #363b44; }
  .reader-tools .reader-edit { color: #84bde5; }
  .reader-tools :is(a,button):hover { background: #20252d; }
}
@media print { .reader-tools, .reader-options { display: none; } }
.miadi-versions {
  border-top: 1px solid #e2e0d8;
  padding-top: 1rem;
  margin-bottom: 1.5rem;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.8rem;
}
.miadi-versions a {
  display: inline-block;
  text-decoration: none;
  color: #1d4e74;
  border: 1px solid #c9c7c0;
  padding: 0.3rem 0.7rem;
  margin: 0 0.4rem 0.4rem 0;
  border-radius: 4px;
}
.miadi-versions a.active {
  background: #1d4e74;
  color: #ffffff;
  border-color: #1d4e74;
}
.miadi-held {
  border-top: 1px solid #e2e0d8;
  padding-top: 1rem;
  margin-bottom: 1.5rem;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.8rem;
  color: #555555;
}
.miadi-held ul { list-style: none; margin: 0; padding: 0; }
.miadi-held li { margin: 0 0 0.65rem; }
.miadi-doc { font-size: 1.08rem; }
.miadi-doc h1 {
  font-size: 1.6rem;
  line-height: 1.25;
  margin: 2rem 0 1rem;
  color: #111111;
}
.miadi-doc h2 {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #1d4e74;
  border-bottom: 1px solid #e2e0d8;
  padding-bottom: 0.4rem;
  margin: 2.5rem 0 1rem;
}
.miadi-doc h3 { font-size: 1.2rem; margin: 1.75rem 0 0.6rem; color: #111111; }
.miadi-doc p { margin: 0 0 1rem; }
.miadi-doc ul { margin: 0 0 1.25rem; padding-left: 1.2rem; }
.miadi-doc li { margin: 0 0 0.6rem; }
.miadi-doc strong { color: #111111; }
.miadi-doc a:not(.mr-ref) { color: #1d4e74; word-break: break-word; }
.miadi-doc blockquote {
  border-left: 3px solid #1d4e74;
  margin: 0 0 1.25rem;
  padding: 0.25rem 0 0.25rem 1rem;
  color: #555555;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.9rem;
}
.miadi-doc code {
  font-family: "Courier New", Courier, monospace;
  background: #f0efe9;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
  font-size: 0.9em;
}
.miadi-doc pre {
  background: #f0efe9;
  padding: 1rem;
  border-radius: 4px;
  overflow-x: auto;
}
.miadi-doc pre code { background: none; padding: 0; }
.miadi-footer {
  border-top: 1px solid #e2e0d8;
  margin-top: 2.5rem;
  padding-top: 1rem;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.75rem;
  color: #555555;
}
.miadi-footer span { color: #1a1a1a; word-break: break-all; }
@media (prefers-color-scheme: dark) {
  .miadi-reader { background: #0f1115; color: #e6e6e3; }
  .miadi-eyebrow { color: #6bb6e8; }
  .miadi-title { color: #f5f5f2; }
  .miadi-meta { color: #9a9a94; }
  .miadi-meta span { color: #e6e6e3; }
  .miadi-actions a, .miadi-btn {
    border-color: #363b44; background: #191c22; color: #6bb6e8;
  }
  .miadi-versions, .miadi-held { border-top-color: #2a2e35; }
  .miadi-held { color: #9a9a94; }
  .miadi-versions a { color: #6bb6e8; border-color: #363b44; }
  .miadi-versions a.active { background: #2b6ea0; color: #ffffff; border-color: #2b6ea0; }
  .miadi-doc h1, .miadi-doc h3, .miadi-doc strong { color: #f5f5f2; }
  .miadi-doc h2 { color: #6bb6e8; border-bottom-color: #2a2e35; }
  .miadi-doc a:not(.mr-ref) { color: #6bb6e8; }
  .miadi-doc blockquote { border-left-color: #2b6ea0; color: #9a9a94; }
  .miadi-doc code, .miadi-doc pre { background: #191c22; }
  .miadi-footer { border-top-color: #2a2e35; color: #9a9a94; }
  .miadi-footer span { color: #e6e6e3; }
}
@media print {
  .miadi-actions, .miadi-versions { display: none; }
  .miadi-reader { background: #ffffff; color: #111111; }
}
`

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return iso
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  if (!UUID_RE.test(id)) return { title: "Review not found — Miadi Review" }
  const review = await getReview(id)
  if (!review) return { title: "Review not found — Miadi Review" }
  const versions = await getVersions(id)
  const latest = versions[0]
  if (latest && !(await mayReadReview(latest.data))) {
    return { title: "Review not found — Miadi Review", robots: { index: false, follow: false } }
  }
  return {
    title: `${review.title ?? "Review"} — Miadi Review`,
    description: review.title
      ? `A loop-to-graph engineering review of "${review.title}".`
      : "A loop-to-graph engineering review.",
    // Public review pages are intentionally indexable so agents/search can
    // reach them by URL. The rest of the app (list/index/feed/manage) stays
    // unadvertised and noindex.
    robots: { index: true, follow: true },
  }
}

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ v?: string; format?: string }>
}) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  // Version selection is driven by a plain query param so it works with no JS.
  const { v, format } = await searchParams

  // ?format=md / ?format=json are conveniences that map onto the dedicated
  // /raw and /json endpoints so agents can request either shape from the page
  // URL itself.
  if (format === "md" || format === "markdown") {
    redirect(`/review/${id}/raw${v ? `?v=${v}` : ""}`)
  }
  if (format === "json") {
    redirect(`/review/${id}/json${v ? `?v=${v}` : ""}`)
  }

  const cookieStore = await cookies()
  const hasPortalSession = isValidPortalSession(
    cookieStore.get(PORTAL_SESSION_COOKIE)?.value,
  )
  if (hasPortalSession) await ensureReviewEventsSchema()
  const review = hasPortalSession ? await getDiverReview(id) : await getReview(id)
  if (!review) notFound()
  const provenanceLine = review.transcript ? transcriptProvenanceLine(review.transcript_provenance) : null
  
  const factoryLink = (
    <a href={`https://miadi.sanctuaireagentique.com/reviews/${review.id}`} target="_blank" rel="noreferrer">
      Open in the factory
    </a>
  )
  const versions = await getVersions(id)
  const typed = typedInfo(versions[0]?.data)
  if (typed && !(await mayReadReview(versions[0].data))) notFound()
  if (versions.length === 0) {
    return (
      <div className="miadi-reader mr-auto-dark">
        <style dangerouslySetInnerHTML={{ __html: READER_CSS }} />
        <div className="miadi-wrap">
          <p className="miadi-eyebrow">Miadi Review · pending</p>
          <h1 className="miadi-title text-balance">
            {review.title ?? "Review in progress"}
          </h1>
          <p className="miadi-meta">
            {formatDate(review.created_at)}
            {review.channel ? ` · channel: ${review.channel}` : null}
          </p>
          <p>The review for this video has not been written yet. Check back soon.</p>
          <div className="miadi-actions">
            {review.video_id ? (
              <a
                href={`https://youtu.be/${review.video_id}`}
                target="_blank"
                rel="noreferrer"
              >
                Watch source
              </a>
            ) : null}
            {factoryLink}
            {review.video_id && review.transcript ? (
              <a
                href={`/review/${review.id}/transcript`}
                target="_blank"
                rel="noreferrer"
              >
                View transcript
              </a>
            ) : null}
          </div>
          {provenanceLine ? <p className="miadi-meta">{provenanceLine}</p> : null}
          {hasPortalSession ? <ReviewCreatedStatus review={review} /> : null}
        </div>
      </div>
    )
  }

  const requested = Number(v)
  const current =
    versions.find((ver) => ver.version === requested) ?? versions[0]
  const currentTyped = typedInfo(current.data)
  const shownTitle = current.title ?? review.title ?? "Untitled review"
  const markdownForPage = typed && currentTyped
    ? withoutLeadingTitle(current.markdown, shownTitle)
    : current.markdown

  const [{ markdown: body, views }, self] = await Promise.all([
    prepare(markdownForPage),
    referenceResolver(`miadi-review:${review.id}`),
  ])
  const holders = referenceHolders(self)
  const holderCount =
    typeof (self as { holder_count?: unknown } | null)?.holder_count === "number"
      ? (self as unknown as { holder_count: number }).holder_count
      : holders.length
  const heldMarkdown = holders
    .map((holder) => {
      const episode = `miadi-chronicle:${holder.number ?? holder.episode}`
      const used = holder.version
        ? holder.version < current.version
          ? ` · used v${holder.version} · this page shows v${current.version}`
          : ` · used v${holder.version}`
        : ""
      return `- ${episode}${holder.relation ? ` · ${holder.relation}` : ""}${used}`
    })
    .join("\n")
  const held = heldMarkdown ? await prepare(heldMarkdown) : null
  const ReferenceLink = createReferenceLink(views)

  return (
    <div className="miadi-reader mr-auto-dark">
      <style dangerouslySetInnerHTML={{ __html: READER_CSS }} />
      <div className="miadi-wrap">
        <ReviewReaderToolbar id={review.id} videoId={review.video_id} hasTranscript={Boolean(review.transcript)} markdown={current.markdown} canEdit={hasPortalSession} />
        <p className="miadi-eyebrow">{typed ? `${typed.type} review` : "Miadi Review"}</p>
        <h1 className="miadi-title text-balance">
          {shownTitle}
        </h1>

        <p className="miadi-meta">
          {formatDate(review.created_at)}
          {" · model: "}
          <span>{current.model}</span>
          {review.channel ? (
            <>
              {" · channel: "}
              <span>{review.channel}</span>
            </>
          ) : null}
        </p>

        {typed && currentTyped ? (
          <p className="miadi-meta">
            Written by the Miadi Factory from {currentTyped.subject}, revision {currentTyped.subject_revision}.
          </p>
        ) : null}
        {provenanceLine ? <p className="miadi-meta">{provenanceLine}</p> : null}
        {hasPortalSession && (
          <div className="reader-options">
            <OptionsDisclosure label="Review options" icon={<SlidersHorizontal size={16} aria-hidden="true" />}>
              <ReviewCreatedStatus review={review} />
              <ReviewOwnerControls review={review} />
              <DiverReadyControl id={review.id} state={review} action={updateDiverFromPortal} noHolders={holderCount === 0} />
            </OptionsDisclosure>
          </div>
        )}

        {versions.length > 1 ? (
          <nav className="miadi-versions" aria-label="Review versions">
            versions:{" "}
            {versions.map((ver) => (
              <a
                key={ver.version}
                href={`?v=${ver.version}`}
                className={ver.version === current.version ? "active" : undefined}
              >
                v{ver.version}
              </a>
            ))}
          </nav>
        ) : null}

        {held ? (
          <section className="miadi-held" aria-label="In the chronicle">
            <p className="miadi-eyebrow">In the chronicle</p>
            <ReactMarkdown
              urlTransform={urlTransform}
              components={{ a: createReferenceLink(held.views) }}
            >
              {held.markdown}
            </ReactMarkdown>
          </section>
        ) : null}

        <article className="miadi-doc">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            urlTransform={urlTransform}
            components={{ a: ReferenceLink }}
          >
            {body}
          </ReactMarkdown>
        </article>
        {typed?.edit_url ? (
          <p className="miadi-footer">
            To correct or add to it, <a href={typed.edit_url} target="_blank" rel="noreferrer">open the walk in the factory</a>.
          </p>
        ) : null}

        <footer className="miadi-footer">
          review id: <span>{review.id}</span>
        </footer>
      </div>
    </div>
  )
}
