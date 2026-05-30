import { NextRequest, NextResponse } from "next/server"
import { runTideJson } from "@miadi/tide"
import type { TideDetectResult } from "@miadi/tide"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const paneParam = req.nextUrl.searchParams.get("pane")?.trim()
  const cwd = req.nextUrl.searchParams.get("cwd")?.trim() || undefined
  let pane: string | undefined

  if (paneParam) {
    if (!/^%?\d+$/.test(paneParam)) {
      return NextResponse.json(
        { error: "pane must be a numeric tmux pane id, with or without %" },
        { status: 400 },
      )
    }
    pane = paneParam.startsWith("%") ? paneParam : `%${paneParam}`
  }

  if (cwd?.includes("\0")) {
    return NextResponse.json({ error: "cwd contains invalid null byte" }, { status: 400 })
  }

  const args = ["detect", "--format", "json"]
  if (pane) args.push("--pane", pane)
  if (cwd) args.push("--cwd", cwd)

  try {
    const data = await runTideJson<TideDetectResult>(args, { timeoutMs: 8_000 })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide detect failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
