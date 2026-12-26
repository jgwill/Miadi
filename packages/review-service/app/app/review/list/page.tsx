import type { Metadata } from "next"
import { headers } from "next/headers"
import { listReviews, type ReviewListCategory, type ReviewSort } from "@/lib/reviews-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Review list — Miadi Review",
  robots: { index: false, follow: false },
}

function getBaseUrl(requestHeaders: Headers) {
  const forwardedHost = requestHeaders.get("x-forwarded-host")
  const host = forwardedHost ?? requestHeaders.get("host") ?? "localhost:3000"
  const forwardedProto = requestHeaders.get("x-forwarded-proto")
  const protocol = forwardedProto ?? (host.startsWith("localhost") ? "http" : "https")
  return `${protocol}://${host}`
}

const SORT_OPTIONS: { value: ReviewSort; label: string }[] = [
  { value: "recent", label: "Latest updated" },
  { value: "created_desc", label: "Newest first" },
  { value: "created_asc", label: "Oldest first" },
]

export default async function ReviewListPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; category?: string }>
}) {
  const { sort: sortParam, category: categoryParam } = await searchParams
  const sort: ReviewSort = SORT_OPTIONS.some((o) => o.value === sortParam)
    ? (sortParam as ReviewSort)
    : "recent"
  const categories: ReviewListCategory[] = ["all", "miadi", "screenwalk"]
  const category: ReviewListCategory = categories.includes(categoryParam as ReviewListCategory)
    ? (categoryParam as ReviewListCategory)
    : "all"

  const [reviews, requestHeaders] = await Promise.all([
    listReviews(10000, 0, sort, true, category),
    headers(),
  ])
  const baseUrl = getBaseUrl(requestHeaders)

  return (
    <main
      style={{
        // Own the background and color scheme so the page renders identically
        // on every device. Previously the near-white title relied on an ambient
        // dark background that some tablets render light, making it invisible.
        colorScheme: "dark",
        background: "#14171c",
        minHeight: "100vh",
        color: "#f5f5f2",
        fontFamily: "Arial, Helvetica, sans-serif",
        lineHeight: 1.5,
      }}
    >
      <div
        style={{
          maxWidth: "760px",
          margin: "0 auto",
          padding: "32px 20px 64px",
        }}
      >
      <h1
        style={{
          margin: "0 0 24px",
          fontSize: "28px",
          lineHeight: 1.2,
          color: "#ffffff",
        }}
      >
        Reviews
      </h1>
      <form
        method="get"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "end",
          gap: "10px",
          margin: "0 0 20px",
        }}
      >
        <label htmlFor="category" style={{ flex: "1 1 180px", display: "grid", gap: "6px", fontSize: "14px", color: "#b9bec7" }}>
          Review type
          <select
            id="category"
            name="category"
            defaultValue={category}
            data-autosubmit
            style={{
              appearance: "none",
              WebkitAppearance: "none",
              width: "100%",
              background: "#1b1e24",
              color: "#f5f5f2",
              border: "1px solid #30343b",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "16px",
              minHeight: "44px",
            }}
          >
            <option value="all">All</option>
            <option value="miadi">Miadi Review</option>
            <option value="screenwalk">Screenwalk Review</option>
          </select>
        </label>
        <label htmlFor="sort" style={{ flex: "1 1 180px", display: "grid", gap: "6px", fontSize: "14px", color: "#b9bec7" }}>
          Sort by
          <select
            id="sort"
            name="sort"
            defaultValue={sort}
            data-autosubmit
            style={{
              appearance: "none",
              WebkitAppearance: "none",
              width: "100%",
              background: "#1b1e24",
              color: "#f5f5f2",
              border: "1px solid #30343b",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "16px",
              minHeight: "44px",
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          style={{
            background: "#2a2e35",
            color: "#f5f5f2",
            border: "1px solid #30343b",
            borderRadius: "8px",
            padding: "10px 14px",
            fontSize: "16px",
            minHeight: "44px",
            alignSelf: "end",
          }}
        >
          Apply
        </button>
      </form>
      {/* Progressive enhancement: auto-submit on change; the Apply button is
          the no-JS fallback. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "document.querySelectorAll('select[data-autosubmit]').forEach(function(s){s.addEventListener('change',function(){var f=s.form;if(f){f.requestSubmit?f.requestSubmit():f.submit();}});});",
        }}
      />
      {reviews.length === 0 ? (
        <p style={{ color: "#b9bec7" }}>No reviews found.</p>
      ) : (
        <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {reviews.map((review) => {
            const url = `${baseUrl}/review/${review.id}`
            return (
              <li
                key={review.id}
                style={{
                  borderBottom: "1px solid #30343b",
                  padding: "18px 0",
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "18px",
                    lineHeight: 1.35,
                    color: "#ffffff",
                  }}
                >
                  {review.title ?? "Untitled review"}
                </div>
                <div
                  style={{
                    marginTop: "6px",
                    fontFamily: "monospace",
                    fontSize: "14px",
                    color: "#b9bec7",
                    overflowWrap: "anywhere",
                  }}
                >
                  {review.id}
                </div>
                <a
                  href={url}
                  style={{
                    display: "inline-block",
                    marginTop: "4px",
                    color: "#6bb6e8",
                    textDecoration: "underline",
                    textUnderlineOffset: "3px",
                    overflowWrap: "anywhere",
                  }}
                >
                  {url}
                </a>
              </li>
            )
          })}
        </ul>
      )}
      </div>
    </main>
  )
}
