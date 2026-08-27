import { notFound } from "next/navigation"
import type { Metadata } from "next"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { getReview, getVersions } from "@/lib/reviews-store"
import { CopyMarkdownButton } from "@/components/copy-markdown-button"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// UUID guard: without a full valid id you cannot reach a review.
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Self-contained, e-reader-safe stylesheet. Uses only plain hex colors, system
// fonts, and simple block-flow layout — no oklch(), no CSS cascade layers, no
// flexbox gap, and no required JavaScript. This guarantees the reading page
// renders on old browser engines like Kobo/Kindle as well as modern ones.
//
// Dark theme is the default (preferred). Light-preferring devices get the paper
// look via a prefers-color-scheme override, and print is forced to white.
const READER_CSS = `
.miadi-reader {
  background: #0f1115;
  color: #e6e6e3;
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
  color: #6bb6e8;
  margin: 0 0 0.75rem;
}
.miadi-title {
  font-size: 1.9rem;
  line-height: 1.2;
  font-weight: 700;
  margin: 0 0 1rem;
  color: #f5f5f2;
}
.miadi-meta {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.75rem;
  color: #9a9a94;
  margin: 0 0 1.25rem;
  padding: 0;
}
.miadi-meta span { color: #e6e6e3; }
.miadi-actions { margin: 0 0 1.5rem; }
.miadi-actions a,
.miadi-btn {
  display: inline-block;
  border: 1px solid #363b44;
  background: #191c22;
  color: #6bb6e8;
  font-family: Georgia, serif;
  font-size: 0.95rem;
  text-decoration: none;
  padding: 0.55rem 0.9rem;
  margin: 0 0.5rem 0.5rem 0;
  border-radius: 4px;
  cursor: pointer;
}
.miadi-versions {
  border-top: 1px solid #2a2e35;
  padding-top: 1rem;
  margin-bottom: 1.5rem;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.8rem;
}
.miadi-versions a {
  display: inline-block;
  text-decoration: none;
  color: #6bb6e8;
  border: 1px solid #363b44;
  padding: 0.3rem 0.7rem;
  margin: 0 0.4rem 0.4rem 0;
  border-radius: 4px;
}
.miadi-versions a.active {
  background: #2b6ea0;
  color: #ffffff;
  border-color: #2b6ea0;
}
.miadi-doc { font-size: 1.08rem; }
.miadi-doc h1 {
  font-size: 1.6rem;
  line-height: 1.25;
  margin: 2rem 0 1rem;
  color: #f5f5f2;
}
.miadi-doc h2 {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #6bb6e8;
  border-bottom: 1px solid #2a2e35;
  padding-bottom: 0.4rem;
  margin: 2.5rem 0 1rem;
}
.miadi-doc h3 { font-size: 1.2rem; margin: 1.75rem 0 0.6rem; color: #f5f5f2; }
.miadi-doc p { margin: 0 0 1rem; }
.miadi-doc ul { margin: 0 0 1.25rem; padding-left: 1.2rem; }
.miadi-doc li { margin: 0 0 0.6rem; }
.miadi-doc strong { color: #f5f5f2; }
.miadi-doc a { color: #6bb6e8; word-break: break-word; }
.miadi-doc blockquote {
  border-left: 3px solid #2b6ea0;
  margin: 0 0 1.25rem;
  padding: 0.25rem 0 0.25rem 1rem;
  color: #9a9a94;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.9rem;
}
.miadi-doc code {
  font-family: "Courier New", Courier, monospace;
  background: #191c22;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
  font-size: 0.9em;
}
.miadi-doc pre {
  background: #191c22;
  padding: 1rem;
  border-radius: 4px;
  overflow-x: auto;
}
.miadi-doc pre code { background: none; padding: 0; }
.miadi-footer {
  border-top: 1px solid #2a2e35;
  margin-top: 2.5rem;
  padding-top: 1rem;
  font-family: "Courier New", Courier, monospace;
  font-size: 0.75rem;
  color: #9a9a94;
}
.miadi-footer span { color: #e6e6e3; word-break: break-all; }
@media (prefers-color-scheme: light) {
  .miadi-reader { background: #fbfbf9; color: #1a1a1a; }
  .miadi-eyebrow { color: #1d4e74; }
  .miadi-title { color: #111111; }
  .miadi-meta { color: #555555; }
  .miadi-meta span { color: #1a1a1a; }
  .miadi-actions a, .miadi-btn {
    border-color: #c9c7c0; background: #ffffff; color: #1d4e74;
  }
  .miadi-versions { border-top-color: #e2e0d8; }
  .miadi-versions a { color: #1d4e74; border-color: #c9c7c0; }
  .miadi-versions a.active { background: #1d4e74; color: #ffffff; border-color: #1d4e74; }
  .miadi-doc h1, .miadi-doc h3, .miadi-doc strong { color: #111111; }
  .miadi-doc h2 { color: #1d4e74; border-bottom-color: #e2e0d8; }
  .miadi-doc a { color: #1d4e74; }
  .miadi-doc blockquote { border-left-color: #1d4e74; color: #555555; }
  .miadi-doc code, .miadi-doc pre { background: #f0efe9; }
  .miadi-footer { border-top-color: #e2e0d8; color: #555555; }
  .miadi-footer span { color: #1a1a1a; }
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
  return {
    title: `${review.title ?? "Review"} — Miadi Review`,
    description: review.title
      ? `A loop-to-graph engineering review of "${review.title}".`
      : "A loop-to-graph engineering review.",
    robots: { index: false, follow: false },
  }
}

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ v?: string }>
}) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const review = await getReview(id)
  if (!review) notFound()

  const versions = await getVersions(id)
  if (versions.length === 0) notFound()

  // Version selection is driven by a plain query param so it works with no JS.
  const { v } = await searchParams
  const requested = Number(v)
  const current =
    versions.find((ver) => ver.version === requested) ?? versions[0]

  return (
    <div className="miadi-reader">
      <style dangerouslySetInnerHTML={{ __html: READER_CSS }} />
      <div className="miadi-wrap">
        <p className="miadi-eyebrow">Miadi Review</p>
        <h1 className="miadi-title text-balance">
          {current.title ?? review.title ?? "Untitled review"}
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
          <CopyMarkdownButton markdown={current.markdown} />
        </div>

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

        <article className="miadi-doc">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {current.markdown}
          </ReactMarkdown>
        </article>

        <footer className="miadi-footer">
          review id: <span>{review.id}</span>
        </footer>
      </div>
    </div>
  )
}
