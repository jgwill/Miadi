import { ReviewList } from "@/components/reviews/review-list"
import { reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { reviewsDoor } from "./door"

export const dynamic = "force-dynamic"

/** /reviews — every review, for a person with the read tier. jgwill/Miadi#961. */
export default async function ReviewsPage() {
  const door = await reviewsDoor({ href: reviewServiceBase(), label: "The review service's own pages" })
  return door ?? <ReviewList />
}
