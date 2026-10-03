import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { openCompanion, TideError } from "@miadi/tide"

/**
 * Open an episode's companion seat from the cockpit (jgwill/Miadi#714).
 *
 * Body:
 *   episode   episode number or vessel folder name     required
 *   seat      companion seat key, default "mia"        optional
 *   archive   the person's word to rename the existing optional, default false
 *             session -arch-<yyMMddHHmm> and open a new one
 *   run       act; without it the answer is the plan    optional, default false
 *
 * The cockpit always asks without `run` first and shows the plan, then sends the
 * same body with `run` when the person presses Run.
 *
 * Gate: the writer tier, or a named person arriving over the Tailscale service,
 * as `app/api/tide/steer` accepts. This route is pressed by a person on the
 * `/tide` page, often from a phone, and carrying a writer token there is how that
 * token leaked on 2026-07-29. Opening a seat starts an agent with permissions
 * bypassed in a tmux session, so the gate runs before the body is read.
 *
 * Answers: 200 with the plan, or the steps taken (`exitCode` 0, or 3 when done
 * with warnings); 409 when tide refused (`exitCode` 4: another seat listens, the
 * seat to archive still listens, or the pane runs something else); 423 when tide
 * is not in controller mode (`exitCode` 2); 400 for a bad body; 502 when tide
 * itself failed.
 */
async function isAuthorizedWriter(request: NextRequest): Promise<boolean> {
  if (isTrustedTailnetRequest(request)) return true
  return isWriterRequest(request)
}

const STATUS_BY_EXIT: Record<number, number> = { 0: 200, 3: 200, 4: 409, 2: 423 }

export async function POST(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!(await isAuthorizedWriter(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Opening a companion seat needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let body: { episode?: unknown; seat?: unknown; archive?: unknown; run?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const episode = typeof body.episode === "number" ? String(body.episode) : body.episode
  if (typeof episode !== "string" || !episode.trim()) {
    return NextResponse.json({ error: "episode (number or vessel folder) is required" }, { status: 400 })
  }
  if (body.seat !== undefined && typeof body.seat !== "string") {
    return NextResponse.json({ error: "seat must be a string" }, { status: 400 })
  }

  try {
    const result = await openCompanion({
      episode: episode.trim(),
      seat: body.seat as string | undefined,
      archive: body.archive === true,
      run: body.run === true,
    })
    return NextResponse.json(result, { status: STATUS_BY_EXIT[result.exitCode] ?? 502 })
  } catch (err) {
    if (err instanceof TideError && err.kind === "unknown") {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
