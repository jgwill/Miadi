import { NextRequest, NextResponse } from "next/server"
import { getHerdrInventory } from "@miadi/tide"

export const dynamic = "force-dynamic"

/**
 * herdr inventory snapshot for the cockpit — workspaces + panes (tabs with
 * `?tabs=1`). herdr not running is a NORMAL state, not a failure: the response
 * is always 200, with `available: false` + the error message when the CLI is
 * unreachable, so the UI can simply hide the herdr section.
 */
export async function GET(req: NextRequest) {
  try {
    const inventory = await getHerdrInventory({
      includeTabs: req.nextUrl.searchParams.get("tabs") === "1",
    })
    return NextResponse.json({ available: true, ...inventory })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "herdr inventory failed"
    return NextResponse.json({ available: false, error: msg })
  }
}
