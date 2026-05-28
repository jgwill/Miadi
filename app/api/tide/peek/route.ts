import { NextRequest, NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function GET(req: NextRequest) {
  const pane = req.nextUrl.searchParams.get("pane")
  const lines = req.nextUrl.searchParams.get("lines") ?? "30"

  if (!pane || !/^\d+$/.test(pane)) {
    return NextResponse.json({ error: "pane must be a numeric pane index (without %)" }, { status: 400 })
  }
  const linesInt = Math.min(200, Math.max(1, parseInt(lines, 10) || 30))

  try {
    const { stdout } = await execAsync(
      `/home/jgi/anaconda3/bin/tide operator peek %${pane} --lines ${linesInt} --format json`,
      { timeout: 8000 }
    )
    return NextResponse.json(JSON.parse(stdout))
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator peek failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
