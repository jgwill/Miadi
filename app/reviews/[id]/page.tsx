import { notFound } from "next/navigation"
import { reviewIdOf } from "@miadi/connector/reviews"
import { ReviewView } from "@/components/reviews/review-view"
import { reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { reviewsDoor } from "../door"

export const dynamic = "force-dynamic"

/** /reviews/<uuid> — one review in the factory; a visitor is shown the way to its public page. jgwill/Miadi#961. */
export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const id = reviewIdOf((await params).id)
  if (!id) notFound()
  const door = await reviewsDoor({ href: `${reviewServiceBase()}/review/${id}`, label: "Read this review on the review service" })
  return door ?? <ReviewView id={id} />
}
