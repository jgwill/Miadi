/**
 * POST /api/pr/[owner]/[repo]/[number]/feedback
 *
 * Records human feedback for a PR review work item.
 * Used by Apple Watch / iOS Shortcuts to capture dictated feedback.
 */

import { NextRequest, NextResponse } from "next/server"
import {
  getOrCreateSession,
  addFeedback,
  prId,
} from "@/lib/pr-review-session"
import { Redis } from "@upstash/redis"
import type { FeedbackRequest, PRReviewWorkItem } from "@/types/pr-review"
import { requireApiAccess } from "@/lib/api-access"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ owner: string; repo: string; number: string }> }
) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const { owner, repo, number: numStr } = await params
    const prNumber = parseInt(numStr, 10)
    if (isNaN(prNumber)) {
      return NextResponse.json({ error: "Invalid PR number" }, { status: 400 })
    }

    const body = (await request.json()) as FeedbackRequest
    if (!body.item_id || !body.reviewer || !body.feedback) {
      return NextResponse.json(
        { error: "Missing required fields: item_id, reviewer, feedback" },
        { status: 400 }
      )
    }

    // Ensure session exists
    await getOrCreateSession(owner, repo, prNumber)

    // Resolve file from work item
    const id = prId(owner, repo, prNumber)
    const itemKey = `pr:${id}:workitem:${body.item_id}`
    const item = await redis.get<PRReviewWorkItem>(itemKey)
    const filePath = item?.file ?? body.item_id

    const feedbackEntry = {
      id: `fb-${crypto.randomUUID()}`,
      reviewer: body.reviewer,
      text: body.feedback,
      timestamp: Date.now(),
    }

    await addFeedback(owner, repo, prNumber, filePath, feedbackEntry)

    return NextResponse.json({
      message: "Feedback recorded",
      feedback_id: feedbackEntry.id,
      file: filePath,
    })
  } catch (error) {
    console.error("Error recording feedback:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
