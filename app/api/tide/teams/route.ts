import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest } from "@/lib/api-access"
import { identityOf } from "@/lib/identity"
import { factoryDir } from "@/lib/factory-review-ready"
import {
  assignTeams,
  loadTeams,
  recordTeamChange,
  resolveTeam,
  teamName,
  teamsSummary,
  type TeamAssignment,
  type TeamChangeActor,
} from "@/lib/factory-teams"
import { NextRequest, NextResponse } from "next/server"
import { sessionTeams, setSessionTeam, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The team of every live tmux session, and setting one (jgwill/Miadi#817).
 *
 * GET answers the kit's teams and each session's team with the rule that found
 * it (lib/factory-teams.ts, the binding line's rules):
 *   { teams: [{ id, name, level, human_lead, agent_lead }], file, sessions: { <session>: { id, name, source } } }
 * Gate: the reader tier, as /api/tide/terminals.
 *
 * POST { session, team } declares `team` (a team id from the list) on the tmux
 * session, or clears the declaration with `team: null` (or "unassigned"), so the
 * session falls back to the list's rules. Answers { session, team, previous }.
 * Every change is one line in `team-assignments.jsonl` in the factory folder:
 * { at, session, team, previous, by }.
 * Gate: the writer tier, or a named person arriving over the Tailscale service,
 * as app/api/tide/steer accepts.
 *   400  unknown team id, a session tmux does not have, or a bad body
 *   401  neither a writer nor a named tailnet person
 *   502  tmux failed
 */

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

function tmuxFailure(err: unknown) {
  const message = err instanceof Error ? err.message : "tmux failed"
  return json({ error: message }, err instanceof TideError ? 502 : 500)
}

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  const catalog = loadTeams()
  let live
  try {
    live = await sessionTeams()
  } catch (err) {
    return tmuxFailure(err)
  }
  return json({ teams: teamsSummary(catalog), file: catalog.file, sessions: assignTeams(catalog, live) })
}

/** Whose request changed the team: the token's person, else the tailnet person, else the writer token. */
async function actorOf(req: NextRequest): Promise<TeamChangeActor> {
  const identity = await identityOf(req).catch(() => null)
  if (identity && !identity.system) return { kind: "person", id: identity.person.id, name: identity.person.name }
  if (isTrustedTailnetRequest(req)) {
    const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
    if (login) return { kind: "tailnet", id: login, name: req.headers.get("tailscale-user-name")?.trim() || login }
  }
  return { kind: "writer token" }
}

export async function POST(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!isTrustedTailnetRequest(req) && !(await isWriterRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Setting a session's team needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let body: { session?: unknown; team?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: "invalid JSON" }, 400)
  }
  const session = typeof body.session === "string" ? body.session.trim() : ""
  if (!session) return json({ error: "session (a tmux session name) is required" }, 400)
  if (body.team === undefined) return json({ error: "team is required: a team id, or null to clear the declaration" }, 400)
  if (body.team !== null && typeof body.team !== "string") {
    return json({ error: "team must be a team id, or null to clear the declaration" }, 400)
  }
  // "unassigned" is what GET answers for no team, so sending it back clears the declaration too.
  const asked = typeof body.team === "string" ? body.team.trim() : null
  if (asked === "") return json({ error: "team must be a team id, or null to clear the declaration" }, 400)
  const wanted = asked !== null && asked !== "unassigned" ? asked : null

  const catalog = loadTeams()
  if (wanted !== null && !catalog.teams.some((t) => t.id === wanted)) {
    const known = catalog.teams.map((t) => t.id).join(", ")
    return json({ error: `unknown team "${wanted}"${known ? `; the list has ${known}` : `; ${catalog.error ?? "the list is empty"}`}` }, 400)
  }

  let live
  try {
    live = await sessionTeams()
  } catch (err) {
    return tmuxFailure(err)
  }
  const facts = live.find((s) => s.session === session)
  if (!facts) return json({ error: `tmux has no session "${session}"` }, 400)

  const previous = resolveTeam(catalog, facts)
  try {
    await setSessionTeam(session, wanted)
  } catch (err) {
    return tmuxFailure(err)
  }
  const team: TeamAssignment =
    wanted !== null
      ? { id: wanted, name: teamName(catalog, wanted), source: "declared" }
      : resolveTeam(catalog, { ...facts, declared: null })

  const by = await actorOf(req)
  try {
    recordTeamChange(factoryDir(), { session, team, previous, by })
  } catch (err) {
    // The option is set; a ledger that cannot be written is said, not hidden.
    console.error("[tide/teams] team set but the ledger line was not written", err)
    return json({ session, team, previous, ledger: "not written" })
  }
  return json({ session, team, previous })
}
