import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getReview, getVersions } from "@/lib/reviews-store"
import { ReviewView } from "@/components/review-view"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// UUID guard: without a full valid id you cannot reach a review.
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const review = await getReview(id)
  if (!review) notFound()

  const versions = await getVersions(id)
  if (versions.length === 0) notFound()

  return (
    <ReviewView
      review={{
        id: review.id,
        title: review.title,
        video_id: review.video_id,
        channel: review.channel,
        created_at: review.created_at,
        versions: versions.map((v) => ({
          version: v.version,
          model: v.model,
          title: v.title,
          markdown: v.markdown,
          created_at: v.created_at,
        })),
      }}
    />
  )
}
