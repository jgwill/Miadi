/**
 * GET /api/pr/[owner]/[repo]/[number]/next-item?reviewer={user_id}
 *
 * Returns the next pending review work item for a given reviewer.
 * Used by Apple Watch / iOS Shortcuts to step through files.
 */

import { NextRequest, NextResponse } from "next/server"
import { getOrCreateSession, getNextItem } from "@/lib/pr-review-session"
import { requireApiAccess } from "@/lib/api-access"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ owner: string; repo: string; number: string }> }
) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const { owner, repo, number: numStr } = await params
    const prNumber = parseInt(numStr, 10)
    if (isNaN(prNumber)) {
      return NextResponse.json({ error: "Invalid PR number" }, { status: 400 })
    }

    const reviewer = request.nextUrl.searchParams.get("reviewer")
    if (!reviewer) {
      return NextResponse.json(
        { error: "Missing required query parameter: reviewer" },
        { status: 400 }
      )
    }

    // Ensure a session exists
    await getOrCreateSession(owner, repo, prNumber)

    const item = await getNextItem(owner, repo, prNumber, reviewer)
    if (!item) {
      return NextResponse.json(
        { message: "No pending items", done: true },
        { status: 200 }
      )
    }

    return NextResponse.json({
      item_id: item.item_id,
      file: item.file,
      summary: item.summary,
      prompt: item.prompt,
      span_id: item.span_id,
    })
  } catch (error) {
    console.error("Error fetching next review item:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
