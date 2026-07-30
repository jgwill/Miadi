import { requireMiadiAuth } from "@/lib/api-gate"
import { NextRequest, NextResponse } from "next/server"
import { peek, HERDR_PANE_ID_PATTERN } from "@miadi/tide"

export async function GET(req: NextRequest) {
  const denied = requireMiadiAuth(req, { write: true });
  if (denied) return denied;
  const pane = req.nextUrl.searchParams.get("pane")
  const lines = req.nextUrl.searchParams.get("lines") ?? "30"
  const multiplexer = req.nextUrl.searchParams.get("multiplexer")
  const paneLabel = req.nextUrl.searchParams.get("paneLabel")

  if (multiplexer !== null && multiplexer !== "tmux" && multiplexer !== "herdr") {
    return NextResponse.json({ error: `multiplexer must be "tmux" or "herdr"` }, { status: 400 })
  }

  if (multiplexer === "herdr") {
    // herdr targeting mirrors /api/tide/steer: EITHER a session-scoped pane id
    // OR a durable pane label (label wins — re-resolved to the current id at
    // read time, so peeks survive herdr restarts).
    const label = paneLabel !== null && paneLabel.trim().length > 0 ? paneLabel : undefined
    if (paneLabel !== null && label === undefined) {
      return NextResponse.json({ error: "paneLabel must be a non-empty string" }, { status: 400 })
    }
    const paneId = pane !== null && pane.length > 0 ? pane : undefined
    if (paneId !== undefined && !HERDR_PANE_ID_PATTERN.test(paneId)) {
      return NextResponse.json({ error: `pane must be a herdr pane id (e.g. "w1:p2")` }, { status: 400 })
    }
    if (paneId === undefined && label === undefined) {
      return NextResponse.json({ error: "herdr peek requires a pane id or a non-empty paneLabel" }, { status: 400 })
    }
    const linesInt = Math.min(200, Math.max(1, parseInt(lines, 10) || 30))

    try {
      const data = await peek(paneId ?? "", linesInt, { multiplexer: "herdr", paneLabel: label })
      return NextResponse.json(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "tide operator peek failed"
      return NextResponse.json({ error: msg }, { status: 500 })
    }
  }

  // tmux path — behavior unchanged. paneLabel is rejected here (400) so the
  // package-level TideError never surfaces as a 500 for a caller-shape mistake.
  if (paneLabel !== null) {
    return NextResponse.json({ error: `paneLabel is herdr-only — pass multiplexer: "herdr"` }, { status: 400 })
  }
  if (!pane || !/^\d+$/.test(pane)) {
    return NextResponse.json({ error: "pane must be a numeric pane index (without %)" }, { status: 400 })
  }
  const linesInt = Math.min(200, Math.max(1, parseInt(lines, 10) || 30))

  try {
    const data = await peek(pane, linesInt)
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator peek failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
