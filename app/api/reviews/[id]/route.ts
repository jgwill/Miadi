/**
 *   GET /api/reviews/<uuid>?v=<n>
 *
 * One review as the factory holds it: every version with the text of the chosen one and what changed from the one
 * before, its transcript's state and link, its kind and speakers, the episodes and circles that hold it, every
 * connector record that names it oldest first, the requests that wait for a decision and the capabilities named on
 * it. Needs a signed-in person with the read tier: 401 for a visitor, 403 below the tier. jgwill/Miadi#961.
 */

import { NextResponse } from "next/server"
import { reviewIdOf } from "@miadi/connector/reviews"
import { readFactoryReview } from "@/lib/factory-reviews"
import { NO_STORE, reviewReader } from "@/lib/factory-reviews-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 60

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const reader = await reviewReader(request)
  if (reader instanceof Response) return reader
  const id = reviewIdOf((await context.params).id)
  if (!id) return NextResponse.json({ error: "invalid_id", message: "Name a review by its id." }, { status: 400, headers: NO_STORE })
  const asked = Number(new URL(request.url).searchParams.get("v"))
  try {
    const review = await readFactoryReview(id, reader.viewer, {
      ...(Number.isInteger(asked) && asked >= 1 ? { version: asked } : {}),
      visible: await reader.visible(),
      identity: reader.access.identity,
    })
    if (!review) return NextResponse.json({ error: "not_found", message: `The review service holds no review ${id}.` }, { status: 404, headers: NO_STORE })
    return NextResponse.json(review, { headers: NO_STORE })
  } catch (error) {
    return NextResponse.json({ error: "review_service", message: error instanceof Error ? error.message : String(error) }, { status: 502, headers: NO_STORE })
  }
}
