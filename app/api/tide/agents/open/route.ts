import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest, personAccess } from "@/lib/api-access"
import { identityOf, may } from "@/lib/identity"
import { notHeld } from "@/lib/tide-annotate-access"
import { NextRequest, NextResponse } from "next/server"
import { AGENT_SESSION_KEY, openAgentSession, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Open one agent session in the cockpit, by its id (jgwill/Miadi#868). What /missions asks when
 * a person opens a mission's session in /tide, in place of copying its session-door line.
 *
 * Body:
 *   session   a session id, or its first 8 characters or more   required
 *   run       resume it when it does not run                    optional, default false
 *
 * Without `run` the answer is `tide agents open`'s plan: `running` with the pane it runs in
 * (nothing starts), `resume` with the tmux session it would be resumed in and the command, or
 * `refused` with the reason. The page shows a `resume` plan and sends the same body with `run`
 * when the person presses Resume. Nothing is ever typed into an existing pane.
 *
 * Gate: the writer tier, or a named person arriving over the Tailscale service, as
 * `app/api/tide/companion` accepts: resuming starts an agent with its launch alias, permissions
 * bypassed for most. A named person who resumes holds `tide_submit`, the permission that already
 * covers pressing Enter in a pane.
 *
 * Answers: 200 with the plan, or with `executed` and the new pane; 409 refused (exit 4);
 * 400 a bad body or a session the binding line does not hold; 423 tide is not in controller
 * mode or will not run without a terminal; 502 tmux or tide failed.
 */
async function isAuthorizedWriter(request: NextRequest): Promise<boolean> {
  if (isTrustedTailnetRequest(request)) return true
  return isWriterRequest(request)
}

function exitTwo(output: string): { status: number; error: string } {
  const usage = /^Error: (.+)$/m.exec(output)
  if (usage) return { status: 400, error: usage[1].trim() }
  if (/interactive local terminal/.test(output)) {
    return { status: 423, error: "tide will not run without a terminal: the server lacks TIDE_ALLOW_NON_INTERACTIVE_RUN=1" }
  }
  if (/ACTIVE_CONTROLLER/.test(output)) return { status: 423, error: "tide is in observer mode. On gaia run: tide mode controller" }
  return { status: 502, error: output.trim() || "tide exited 2 and said nothing" }
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!(await isAuthorizedWriter(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Opening a session in tide needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let body: { session?: unknown; run?: unknown }
  try { body = await req.json() } catch { return json({ error: "invalid JSON" }, 400) }
  const session = typeof body.session === "string" ? body.session.trim().toLowerCase() : ""
  if (!AGENT_SESSION_KEY.test(session)) return json({ error: "session must be a session id or its first 8 characters or more" }, 400)
  const run = body.run === true

  if (run) {
    const presented = await identityOf(req).catch(() => null)
    const person = presented
      ? (presented.system ? null : presented)
      : ((await personAccess(req).catch(() => null))?.identity ?? null)
    if (person && !(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")
  }

  try {
    const result = await openAgentSession({ session, run })
    if (result.exitCode === 2 && !result.plan) {
      const { status, error } = exitTwo(result.message ?? "")
      return json({ ...result, error }, status)
    }
    if (result.exitCode === 4) return json({ ...result, error: result.plan?.reason ?? "tide refused" }, 409)
    if (result.exitCode !== 0 || !result.plan) return json({ ...result, error: result.message || `tide exited ${result.exitCode}` }, 502)
    return json(result)
  } catch (err) {
    if (err instanceof TideError && err.kind === "unknown") return json({ error: err.message }, 400)
    return json({ error: err instanceof Error ? err.message : String(err) }, 502)
  }
}
