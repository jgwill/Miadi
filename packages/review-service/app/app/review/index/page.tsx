import type { Metadata } from "next"
import { headers } from "next/headers"
import { listReviews } from "@/lib/reviews-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Review index — Miadi Review",
  robots: { index: false, follow: false, noarchive: true },
}

function getBaseUrl(requestHeaders: Headers) {
  const forwardedHost = requestHeaders.get("x-forwarded-host")
  const host = forwardedHost ?? requestHeaders.get("host") ?? "localhost:3000"
  const forwardedProto = requestHeaders.get("x-forwarded-proto")
  const protocol = forwardedProto ?? (host.startsWith("localhost") ? "http" : "https")
  return `${protocol}://${host}`
}

export default async function ReviewIndexPage() {
  const [reviews, requestHeaders] = await Promise.all([listReviews(10000, 0, "recent", false), headers()])
  const baseUrl = getBaseUrl(requestHeaders)

  return (
    <main
      style={{
        maxWidth: "760px",
        margin: "0 auto",
        padding: "32px 20px 64px",
        fontFamily: "Arial, Helvetica, sans-serif",
        color: "#f5f5f2",
        lineHeight: 1.5,
      }}
    >
      <h1 style={{ margin: "0 0 10px", fontSize: "28px", color: "#ffffff" }}>
        Review index
      </h1>
      <p style={{ margin: "0 0 28px", color: "#b9bec7" }}>
        {reviews.length} stored reviews
      </p>
      {reviews.length === 0 ? (
        <p style={{ color: "#b9bec7" }}>No reviews found.</p>
      ) : (
        <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {reviews.map((review) => {
            const publicUrl = `${baseUrl}/review/${review.id}`
            return (
              <li key={review.id} style={{ borderBottom: "1px solid #30343b", padding: "18px 0" }}>
                <div style={{ fontSize: "18px", fontWeight: 600, color: "#ffffff" }}>
                  {review.title ?? "Untitled review"}
                </div>
                <div style={{ marginTop: "6px", fontFamily: "monospace", fontSize: "14px", color: "#b9bec7", overflowWrap: "anywhere" }}>
                  {review.id}
                </div>
                <div style={{ marginTop: "6px", fontSize: "14px", color: "#8f98a5" }}>
                  Source: {review.video_url}
                </div>
                <a href={publicUrl} style={{ display: "inline-block", marginTop: "6px", color: "#6bb6e8", textDecoration: "underline", textUnderlineOffset: "3px", overflowWrap: "anywhere" }}>
                  {publicUrl}
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
