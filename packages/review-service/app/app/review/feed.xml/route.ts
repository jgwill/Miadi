import { headers } from "next/headers"
import { listFeedReviews } from "@/lib/reviews-store"
import { feedExcerpt } from "@/lib/feed-excerpt"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function escapeXml(value: string) {
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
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

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const kind = params.get("kind")?.trim() || null
  const full = params.get("full")
  if ((full !== null && !["0", "1"].includes(full)) || (kind && kind.length > 128)) {
    return new Response("Use full=1 for the archive and a kind slug up to 128 characters.", { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } })
  }
  const [reviews, requestHeaders] = await Promise.all([listFeedReviews(kind, full === "1"), headers()])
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
      ${review.kind ? `<category>${escapeXml(review.kind)}</category>` : ""}
      <description>${escapeXml([review.channel, feedExcerpt(review.opening ?? "") || title].filter(Boolean).join("\n\n"))}</description>
      <pubDate>${new Date(review.created_at).toUTCString()}</pubDate>
    </item>`
    })
    .join("")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Miadi Reviews${kind ? ` · ${escapeXml(kind)}` : ""}</title>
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
