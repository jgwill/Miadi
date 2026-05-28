import { NextRequest, NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(req: NextRequest) {
  let body: { pane?: unknown; message?: unknown; execute?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const { pane, message, execute } = body
  if (typeof pane !== "string" || !/^\d+$/.test(pane)) {
    return NextResponse.json({ error: "pane must be a numeric index" }, { status: 400 })
  }
  if (typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json({ error: "message required" }, { status: 400 })
  }
  if (message.length > 2000) {
    return NextResponse.json({ error: "message too long (max 2000 chars)" }, { status: 400 })
  }

  // Sanitize: no shell metacharacters in the pane ID (already validated as digits above)
  const safeMessage = message.replace(/'/g, "'\\''")

  try {
    if (execute) {
      // Actually send to the pane
      const { stdout } = await execAsync(
        `/home/jgi/anaconda3/bin/tide operator send %${pane} --message '${safeMessage}' --run --format json`,
        { timeout: 10000 }
      )
      return NextResponse.json({ mode: "sent", result: JSON.parse(stdout) })
    } else {
      // Dry-run: just build the proposal
      const { stdout } = await execAsync(
        `/home/jgi/anaconda3/bin/tide operator steer-proposal %${pane} --message '${safeMessage}' --peek-lines 10 --format json`,
        { timeout: 10000 }
      )
      return NextResponse.json({ mode: "proposal", result: JSON.parse(stdout) })
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "/home/jgi/anaconda3/bin/tide operator failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
