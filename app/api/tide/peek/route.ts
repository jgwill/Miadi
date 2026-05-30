import { NextRequest, NextResponse } from "next/server"
import { peek } from "@miadi/tide"

export async function GET(req: NextRequest) {
  const pane = req.nextUrl.searchParams.get("pane")
  const lines = req.nextUrl.searchParams.get("lines") ?? "30"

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
