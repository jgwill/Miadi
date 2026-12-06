import { requireApiAccess } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { NextRequest, NextResponse } from "next/server"
import { detect } from "@miadi/tide"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req);
  if (denied) return denied;
  // The pane is one of the factory's own account: what the person holds there comes first (jgwill/Miadi#1165).
  const seat = await factorySeatDenied(req, "read")
  if (seat) return seat
  const paneParam = req.nextUrl.searchParams.get("pane")?.trim()
  const cwd = req.nextUrl.searchParams.get("cwd")?.trim() || undefined

  if (paneParam && !/^%?\d+$/.test(paneParam)) {
    return NextResponse.json(
      { error: "pane must be a numeric tmux pane id, with or without %" },
      { status: 400 },
    )
  }

  if (cwd?.includes("\0")) {
    return NextResponse.json({ error: "cwd contains invalid null byte" }, { status: 400 })
  }

  try {
    // Typed boundary — the route validates input, the @miadi/tide verb owns the
    // CLI arg-array and the `%`-prefix normalization.
    const data = await detect({ pane: paneParam || undefined, detectCwd: cwd })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide detect failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
