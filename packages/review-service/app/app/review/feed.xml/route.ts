import { headers } from "next/headers"
import { listReviews } from "@/lib/reviews-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}

function getBaseUrl(requestHeaders: Headers) {
  const forwardedHost = requestHeaders.get("x-forwarded-host")
  const host = forwardedHost ?? requestHeaders.get("host") ?? "localhost:3000"
  const forwardedProto = requestHeaders.get("x-forwarded-proto")
  const protocol = forwardedProto ?? (host.startsWith("localhost") ? "http" : "https")
  return `${protocol}://${host}`
}

export async function GET() {
  const [reviews, requestHeaders] = await Promise.all([listReviews(10000), headers()])
  const baseUrl = getBaseUrl(requestHeaders)
  const items = reviews
    .map((review) => {
      const publicUrl = `${baseUrl}/review/${review.id}`
      const title = review.title ?? "Untitled review"
      return `
    <item>
      <title>${escapeXml(title)}</title>
      <guid isPermaLink="true">${escapeXml(publicUrl)}</guid>
      <link>${escapeXml(publicUrl)}</link>
      <description>${escapeXml(`Review: ${title}`)}</description>
      <pubDate>${new Date(review.updated_at).toUTCString()}</pubDate>
    </item>`
    })
    .join("")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Miadi Reviews</title>
    <link>${escapeXml(`${baseUrl}/review/index`)}</link>
    <description>Stored Miadi reviews</description>
    <language>en</language>${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  })
}
