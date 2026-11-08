/**
 * POST /api/pr/[owner]/[repo]/[number]/item-complete
 *
 * Marks a review work item as done and clears the reviewer's current item.
 * Used by Apple Watch / iOS Shortcuts when moving to the next file.
 */

import { NextRequest, NextResponse } from "next/server"
import { completeItem } from "@/lib/pr-review-session"
import type { ItemCompleteRequest } from "@/types/pr-review"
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

    const body = (await request.json()) as ItemCompleteRequest
    if (!body.item_id || !body.reviewer) {
      return NextResponse.json(
        { error: "Missing required fields: item_id, reviewer" },
        { status: 400 }
      )
    }

    const success = await completeItem(owner, repo, prNumber, body.item_id, body.reviewer)
    if (!success) {
      return NextResponse.json(
        { error: "Work item not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({ message: "Item marked as complete", item_id: body.item_id })
  } catch (error) {
    console.error("Error completing item:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
