/**
 * POST /api/pr/[owner]/[repo]/[number]/cycle-complete
 *
 * Completes a review cycle and triggers the terminal agent
 * to aggregate feedback into a draft or final GitHub review.
 */

import { NextRequest, NextResponse } from "next/server"
import { completeCycle } from "@/lib/pr-review-session"
import type { CycleCompleteRequest } from "@/types/pr-review"
import { requireApiAccess } from "@/lib/api-access"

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

    const body = (await request.json()) as CycleCompleteRequest
    if (!body.reviewer || !body.mode) {
      return NextResponse.json(
        { error: "Missing required fields: reviewer, mode" },
        { status: 400 }
      )
    }

    if (!["draft_review", "final_review"].includes(body.mode)) {
      return NextResponse.json(
        { error: "mode must be 'draft_review' or 'final_review'" },
        { status: 400 }
      )
    }

    await completeCycle(owner, repo, prNumber, body.reviewer, body.mode)

    return NextResponse.json({
      message: `Review cycle marked as ${body.mode}`,
      reviewer: body.reviewer,
      mode: body.mode,
    })
  } catch (error) {
    console.error("Error completing review cycle:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
