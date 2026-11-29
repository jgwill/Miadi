import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest } from "@/lib/api-access"
import { hostname } from "node:os"
import { NextRequest, NextResponse } from "next/server"
import { openCompanion, TideError } from "@miadi/tide"
import { isSessionModel, SESSION_MODELS } from "@/lib/tide-team-session"

/**
 * Open an episode's companion seat from the cockpit (jgwill/Miadi#714).
 *
 * Body:
 *   episode   episode number or vessel folder name     required
 *   seat      companion seat key, default "mia"        optional
 *   archive   the person's word to rename the existing optional, default false
 *             session -arch-<yyMMddHHmm> and open a new one
 *   model     a model of SESSION_MODELS                 optional, default the launcher's own
 *   codeMode  start the agent in Code Mode               optional, default false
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
 * is not in controller mode or will not run without a terminal (`exitCode` 2);
 * 400 for a bad body or an episode tide cannot find (also `exitCode` 2, click's
 * usage error); 502 when tide itself failed. Every refusal carries `error`, the
 * reason in one line.
 */
async function isAuthorizedWriter(request: NextRequest): Promise<boolean> {
  if (isTrustedTailnetRequest(request)) return true
  return isWriterRequest(request)
}

const STATUS_BY_EXIT: Record<number, number> = { 0: 200, 3: 200, 4: 409 }

// tide exits 2 for three reasons, and only two of them are its controller gate. An episode
// it cannot find is click's usage error, also exit 2. All three answered 423 before, and the
// cockpit read every 423 as observer mode while tide was in controller mode (2026-10-07,
// episode 141 has no vessel).
// The host that answered, and the account its tide runs as: tide's mode is per account on each host,
// so the refusal names where to switch it (H1 of jgwill/Miadi#1098; it read "On gaia" on every host).
const observerRefusal = () =>
  `tide is in observer mode. On ${hostname()}, as ${process.env.USER || "the account that runs this server"}, run: tide mode controller`

function exitTwo(output: string): { status: number; error: string } {
  const usage = /^Error: (.+)$/m.exec(output)
  if (usage) return { status: 400, error: usage[1].trim() }
  if (/interactive local terminal/.test(output)) {
    return { status: 423, error: "tide will not run without a terminal: the server lacks TIDE_ALLOW_NON_INTERACTIVE_RUN=1" }
  }
  if (/ACTIVE_CONTROLLER/.test(output)) return { status: 423, error: observerRefusal() }
  return { status: 502, error: output.trim() || "tide exited 2 and said nothing" }
}

export async function POST(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!(await isAuthorizedWriter(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Opening a companion seat needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let body: { episode?: unknown; seat?: unknown; archive?: unknown; run?: unknown; model?: unknown; codeMode?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const episode = typeof body.episode === "number" ? String(body.episode) : body.episode
  if (typeof episode !== "string" || !episode.trim()) {
    return NextResponse.json({ error: "episode (number or vessel folder) is required" }, { status: 400 })
  }
  if (body.seat !== undefined && typeof body.seat !== "string") {
    return NextResponse.json({ error: "seat must be a string" }, { status: 400 })
  }
  // A model of the fixed list the cockpit offers (lib/tide-team-session.ts), or the launcher's own (jgwill/Miadi#1082).
  const model = body.model === undefined || body.model === null || body.model === "" ? undefined : body.model
  if (model !== undefined && !isSessionModel(model)) {
    return NextResponse.json({ error: `model is one of ${SESSION_MODELS.map((m) => m.id).join(", ")}, or absent for the launcher's own` }, { status: 400 })
  }

  try {
    const result = await openCompanion({
      episode: episode.trim(),
      seat: body.seat as string | undefined,
      archive: body.archive === true,
      model,
      codeMode: body.codeMode === true,
      run: body.run === true,
    })
    if (result.exitCode === 2 && !result.plan) {
      const { status, error } = exitTwo(result.message ?? "")
      return NextResponse.json({ ...result, error }, { status })
    }
    return NextResponse.json(result, { status: STATUS_BY_EXIT[result.exitCode] ?? 502 })
  } catch (err) {
    if (err instanceof TideError && err.kind === "unknown") {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
