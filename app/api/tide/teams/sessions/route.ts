import { hostname } from "node:os"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, personAccess, requireApiAccess } from "@/lib/api-access"
import { assignTeams, loadTeams, recordTeamChange, type TeamAssignment } from "@/lib/factory-teams"
import { factoryDir } from "@/lib/factory-review-ready"
import { identityOf, may } from "@/lib/identity"
import { notHeld } from "@/lib/tide-annotate-access"
import { teamActorOf } from "@/lib/tide-team-actor"
import { parseTeamSessionBody, teamFolders } from "@/lib/tide-team-session"
import { sessionTeams, startTeamSession, teamStartChoices, TideError } from "@miadi/tide"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Start a session on a team from the cockpit (jgwill/Miadi#936).
 *
 * GET answers what a start is chosen from: each team with its own words and the folders it works
 * in (its list's, then those of its live sessions), what this host may launch, and the host.
 * Gate: the reader tier, as /api/tide/teams.
 *
 * POST takes { team, session, cwd, launch, remote, prompt } and answers `mct new`'s plan: `ready`
 * with its `fingerprint`, or `refused` with its `reason`. The page shows the plan, and the same
 * body with `run` and `expect` starts it: `started` with the pane, or `changed` with the new plan
 * when it is no longer the one shown. `launch` is a name GET offered or null for a shell alone,
 * never a command line. Nothing is typed into a session that exists.
 *
 * Gate: the writer tier, or a named person arriving over the Tailscale service, as
 * /api/tide/agents/open. Starting runs an agent, permissions bypassed for most launchers, so a run
 * takes the writer token or a named person who holds `tide_submit`, the permission that already
 * covers pressing Enter in a pane. Every start is one line in the factory's team ledger with who
 * asked (lib/factory-teams.ts).
 *
 * Answers: 200 the plan or the start; 400 a bad body; 401 no identity; 403 the permission is not
 * held; 409 refused or changed; 502 `mct` or tmux failed.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

const failure = (err: unknown) => json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  try {
    const [choices, live] = await Promise.all([teamStartChoices(), sessionTeams()])
    const catalog = loadTeams()
    const assigned = assignTeams(catalog, live)
    const liveOn = (id: string) => live.filter((s) => assigned[s.session]?.id === id)
    return json({
      file: choices.file,
      error: choices.error,
      host: hostname(),
      launches: choices.launches,
      teams: choices.teams.map((t) => ({
        id: t.id,
        name: t.name,
        level: t.level,
        human_lead: t.human_lead,
        agent_lead: t.agent_lead,
        summary: t.summary,
        live: liveOn(t.id).length,
        folders: teamFolders(t.folders, liveOn(t.id).flatMap((s) => (s.cwd ? [s.cwd] : [])), process.cwd()),
      })),
    })
  } catch (err) {
    return failure(err)
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!isTrustedTailnetRequest(req) && !(await isWriterRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Starting a session needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return json({ error: "invalid JSON" }, 400)
  }

  let choices
  try {
    choices = await teamStartChoices()
  } catch (err) {
    return failure(err)
  }
  const parsed = parseTeamSessionBody(raw, choices.launches.map((l) => l.launch))
  if ("error" in parsed) return json({ state: "refused", reason: parsed.error, error: parsed.error }, 400)
  const body = parsed.body

  if (body.run) {
    // A system token is "no person" only when it is the writer; the reader token, or the tailnet
    // with nobody named, is judged as the person it carries, and a run without one is refused.
    const writer = await isWriterRequest(req)
    const presented = await identityOf(req).catch(() => null)
    const person = presented && !presented.system ? presented : writer ? null : ((await personAccess(req).catch(() => null))?.identity ?? null)
    if (person && !(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")
    if (!person && !writer) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Starting a session needs a named Miadi person who holds tide_submit, or the writer token" },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
      )
    }
  }

  let answer
  try {
    answer = await startTeamSession(body)
  } catch (err) {
    return failure(err)
  }
  if (answer.state === "refused" || answer.state === "changed") return json(answer, 409)
  if (answer.state === "started") {
    const team: TeamAssignment = { id: answer.team?.id ?? body.team, name: answer.team?.name ?? null, source: "declared" }
    try {
      recordTeamChange(factoryDir(), { session: body.session, team, previous: null, by: await teamActorOf(req) })
    } catch (err) {
      // The session runs; a ledger that cannot be written is said, not hidden.
      console.error("[tide/teams/sessions] started but the ledger line was not written", err)
      return json({ ...answer, ledger: "not written" })
    }
  }
  return json(answer)
}
