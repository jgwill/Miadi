import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

export const dynamic = "force-dynamic"

const pExecFile = promisify(execFile)

/**
 * Claude Code token usage and estimated cost, computed fresh on every request by
 * `_sessiondata/scripts/token_counter.py --json`.
 *
 * Both paths are absolute on purpose: the service unit pins a narrow `PATH`, and
 * broadening it is forbidden (see `app/api/tide/herdr/route.ts`). The script reads
 * `~/.claude/projects` transcripts, which are mode 600, so the numbers are complete
 * only when the service runs as the user who owns those sessions.
 */
const PYTHON = process.env.TOKEN_COUNTER_PYTHON?.trim() || "/usr/bin/python3"
const SCRIPT = process.env.TOKEN_COUNTER_SCRIPT?.trim() || "/a/src/_sessiondata/scripts/token_counter.py"

const MAX_DAYS = 365
const SESSION_ROWS = 50
const NO_STORE = { "cache-control": "no-store" }

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied

  const days = Number(request.nextUrl.searchParams.get("days") ?? "7")
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    return NextResponse.json(
      { error: "Bad Request", message: `days must be a whole number from 1 to ${MAX_DAYS}` },
      { status: 400, headers: NO_STORE },
    )
  }

  let stdout: string
  try {
    ;({ stdout } = await pExecFile(
      PYTHON,
      [SCRIPT, "--json", "--days", String(days), "--top", String(SESSION_ROWS)],
      { timeout: 60_000, maxBuffer: 16 * 1024 * 1024 },
    ))
  } catch (e) {
    const detail = (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e))
    return NextResponse.json(
      { error: "Bad Gateway", message: `token_counter.py failed: ${detail.slice(-500)}` },
      { status: 502, headers: NO_STORE },
    )
  }

  try {
    return NextResponse.json(JSON.parse(stdout), { headers: NO_STORE })
  } catch {
    return NextResponse.json(
      { error: "Bad Gateway", message: "token_counter.py did not print JSON" },
      { status: 502, headers: NO_STORE },
    )
  }
}
