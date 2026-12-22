import { hostname } from "node:os"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, mayWrite, personAccess, requireApiAccess } from "@/lib/api-access"
import { assignTeams, loadTeams, recordTeamChange, type TeamAssignment } from "@/lib/factory-teams"
import { loadSessionModels } from "@/lib/factory-models"
import { factoryDir } from "@/lib/factory-review-ready"
import { identityOf, may } from "@/lib/identity"
import { notHeld } from "@/lib/tide-annotate-access"
import { teamActorOf } from "@/lib/tide-team-actor"
import { seesPrepared } from "@/lib/tide-prepared"
import { markPreparedStarted, preparedDir, readPrepared } from "@/lib/tide-prepared-store"
import { teamHistory, teamPlaces } from "@/lib/tide-start-places"
import { launchWithModel, parseTeamSessionBody } from "@/lib/tide-team-session"
import { sessionTeams, startTeamSession, teamStartChoices, TideError } from "@miadi/tide"
import { tideAccountAddress } from "@miadi/tide-contract"
import { accountAct, AccountDoorError } from "@/lib/account-door"
import { startTeamSessionInAccount } from "@/lib/account-team-start"
import { ownAccounts, teamAccounts } from "@/lib/cockpit-accounts"
import { requestListingSources } from "@/lib/cockpit-viewer"
import { startGate } from "@/lib/session-gate"
import { reachedBy } from "@/lib/session-reach"
import { listedToFingerprint } from "@/lib/session-reach-words"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Start a session on a team from the cockpit (jgwill/Miadi#936).
 *
 * GET answers what a start is chosen from: each team with its own words and the places it works
 * in (lib/tide-start-places.ts: its own folders, then those of its live sessions, then, for a
 * viewer who may write, those its sessions started in before), each named by its repository, what
 * this host may launch, and the host. `folders` is the same list as paths, and its first is what
 * the form is filled with. Gate: the reader tier, as /api/tide/teams.
 *
 * POST takes { team, session, cwd, launch, model, remote, code_mode, prompt } as JSON and answers `mct new`'s plan: `ready`
 * with its `fingerprint`, or `refused` with its `reason`. The page shows the plan, and the same
 * body with `run` and `expect` starts it: `started` with the pane, or `changed` with the new plan
 * when it is no longer the one shown. `launch` is a name GET offered or null for a shell alone,
 * never a command line, and `model` is one of the kit's list (lib/factory-models.ts) or absent.
 * Nothing is typed into a session that exists.
 *
 * `account` names the account the session runs in, one of the `accounts` GET answers (jgwill/Miadi#1301):
 * those the person holds, and those of a person they hold full trust toward. Absent or null, it
 * is the service's own, as before. Every plan and start answers with its `account`, and
 * `account_default` when nobody had to choose it. Another account runs `mct new` itself
 * (lib/account-team-start.ts). The gates below hold in either case.
 *
 * A start may name the prepared session it comes from, `prepared` (jgwill/Miadi#1022). The record
 * changes nothing in what is admitted: it must wait and be shown to the person who starts, and
 * once the session runs it says who started it and as which session.
 *
 * Gate: the write tier, as /api/tide/agents/open, which today admits the writer token or an admin
 * role. A plan also takes a person on the Tailscale service. Starting runs an agent, permissions
 * bypassed for most launchers, so a start takes a named person who holds `tide_submit`, the
 * permission that already covers pressing Enter in a pane, and never the writer token alone: an
 * agent holds that token, and the controller lease gates agents, never a person (William's ruling,
 * 2026-08-02, app/api/tide/steer). An agent that needs a session runs `mct new` in its own seat.
 * Every start is one line in the factory's team ledger with who asked and what it runs
 * (lib/factory-teams.ts).
 *
 * A browser's request from another site or a sibling host is refused, and the body must be JSON, which
 * a plain form cannot send without a preflight. A script on this origin is not told apart: a
 * Twine book is served here, so a book with a script reaches this door as it reaches /api/tide/steer.
 *
 * Answers: 200 the plan or the start; 400 a bad body; 401 no identity; 403 another site, or the
 * permission is not held; 409 refused or changed; 415 not JSON; 502 `mct` or tmux failed.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

const failure = (err: unknown) => json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  const sources = await requestListingSources(req)
  // The person's own accounts on this host, where a session is started as that account (jgwill/Miadi#1165).
  const own_accounts = (await ownAccounts(sources).catch(() => [])).map((account) => tideAccountAddress(account))
  // A start on a team is a session in the factory's own account: a person who may not start there is offered none
  // (lib/session-gate.ts startGate: the own seat or full trust, or an agent whose person lets it start, jgwill/Miadi#1203).
  if (!(await startGate(req)).ok) return json({ file: null, host: hostname(), launches: [], teams: [], own_accounts, factory_start: false })
  try {
    // Where a session on a team may run for this person, the service's own account first (jgwill/Miadi#1301).
    const [choices, live, accounts] = await Promise.all([teamStartChoices(), sessionTeams(), teamAccounts(sources)])
    const catalog = loadTeams()
    const assigned = assignTeams(catalog, live)
    const liveOn = (id: string) => live.filter((s) => assigned[s.session]?.id === id)
    // Where sessions started before stays on the host for a reader who may not write (jgwill/Miadi#769, A5).
    const history = (await mayWrite(req)) ? teamHistory() : undefined
    const placesOf = (t: { id: string; folders: string[] }) => teamPlaces(t, liveOn(t.id).flatMap((s) => (s.cwd ? [s.cwd] : [])), { history, checkout: process.cwd() })
    return json({
      file: choices.file,
      error: choices.error,
      host: hostname(),
      own_accounts,
      accounts,
      factory_start: true,
      launches: choices.launches,
      teams: choices.teams.map((t) => ({ t, places: placesOf(t) })).map(({ t, places }) => ({
        id: t.id,
        name: t.name,
        level: t.level,
        human_lead: t.human_lead,
        agent_lead: t.agent_lead,
        summary: t.summary,
        live: liveOn(t.id).length,
        folders: places.map((p) => p.folder),
        places,
      })),
    })
  } catch (err) {
    return failure(err)
  }
}

export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site")
  if (site === "cross-site" || site === "same-site") return json({ error: "Starting a session is refused from another site" }, 403)
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return json({ error: "The body must be application/json" }, 415)
  // `?account=<user>@<host>` starts a plain session in the signed-in person's own account, through
  // the door (lib/account-door.ts, `tide-act session-new`). The own seat gives this, and so does a
  // person's choice for their agent (`start_sessions` on the service relation, jgwill/Miadi#1203):
  // no relation alone starts a session in another person's account. Without it, the start is on a
  // team in the factory's own account, as before.
  const named = new URL(req.url).searchParams.get("account")
  if (named) {
    const gate = await startGate(req, { account: named })
    if (!gate.ok) return gate.response
    if (gate.other) {
      let name: unknown
      let expect: unknown
      try {
        const body = (await req.json()) as { session?: unknown; expect_listed_to?: unknown } | null
        name = body?.session
        expect = body?.expect_listed_to
      } catch {
        return json({ error: "invalid JSON" }, 400)
      }
      if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(name)) {
        const reason = "A session name is letters, digits, _ and -, at most 80, and starts with a letter or a digit."
        return json({ state: "refused", reason, error: reason }, 400)
      }
      // The plan said who is listed this account's sessions. When that changed since it was shown,
      // nothing starts: the page shows the new answer and the person confirms that one. An agent
      // starting in its person's account was shown its own listing, not the person's: no check.
      if (typeof expect === "string" && gate.viewer && !gate.agent_of) {
        const now = listedToFingerprint(await reachedBy(gate.viewer.id), tideAccountAddress(gate.account))
        if (now !== expect) {
          const reason = "Who may see your sessions changed since this plan was shown."
          return json({ state: "changed", reason, error: reason, listed_to: now }, 409)
        }
      }
      try {
        const started = JSON.parse(await accountAct(gate.account.user, { verb: "session-new", name })) as { session?: string }
        return json({ state: "started", session: started.session ?? name, account: tideAccountAddress(gate.account) })
      } catch (err) {
        if (err instanceof AccountDoorError && err.kind === "refused") return json({ state: "refused", reason: err.message.replace(/^miadi-local-account: /, ""), error: err.message.replace(/^miadi-local-account: /, "") }, 409)
        return failure(err)
      }
    }
  }
  const raw = (await req.json().catch(() => undefined)) as unknown
  const asked = (raw as { account?: unknown } | null | undefined)?.account
  // The teams are offered to who may start here (GET), so a start on a team elsewhere asks that first.
  const here = await startGate(req)
  if (!here.ok) return here.response
  const seat = typeof asked === "string" ? await startGate(req, { account: asked, team: true }) : here
  if (!seat.ok) return seat.response
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (!isTrustedTailnetRequest(req) && !(await isWriterRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Starting a session needs your Miadi identity on the tailnet or a writer token" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  if (raw === undefined) return json({ error: "invalid JSON" }, 400)

  let choices
  try {
    choices = await teamStartChoices()
  } catch (err) {
    return failure(err)
  }
  const parsed = parseTeamSessionBody(raw, choices.launches.map((l) => l.launch), loadSessionModels())
  if ("error" in parsed) return json({ state: "refused", reason: parsed.error, error: parsed.error }, 400)
  const body = parsed.body

  if (body.run) {
    const presented = await identityOf(req).catch(() => null)
    const person = presented && !presented.system ? presented : ((await personAccess(req).catch(() => null))?.identity ?? null)
    if (!person) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Starting a session needs a named Miadi person who holds tide_submit" },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
      )
    }
    if (!(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")
    if (body.prepared) {
      // After the permission, so a person who may not start learns nothing about a record.
      try {
        const record = readPrepared(preparedDir(), body.prepared)
        const behalf = seat.ok && seat.agent_of?.start ? { on_behalf_of: [seat.agent_of.person_id] } : {}
        if (!record || !seesPrepared(record, { person: person.person.id, ...behalf })) {
          const reason = "No prepared session with this id is shown to you."
          return json({ state: "refused", reason, error: reason }, 404)
        }
        if (record.state !== "waiting") {
          const reason = `This prepared session no longer waits: it was ${record.state}.`
          return json({ state: "refused", reason, error: reason }, 409)
        }
      } catch (err) {
        return failure(err)
      }
    }
  }

  // The plan and the start say which account the session runs in, the default included (jgwill/Miadi#1301).
  const where = { account: tideAccountAddress(seat.account), account_default: !seat.other }
  let answer
  try {
    const options = {
      team: body.team,
      session: body.session,
      cwd: body.cwd,
      launch: launchWithModel(body.launch, body.model),
      remote: body.remote,
      codeMode: body.codeMode,
      prompt: body.prompt,
      run: body.run,
      expect: body.expect,
    }
    answer = { ...(seat.other ? await startTeamSessionInAccount(seat.account, options) : await startTeamSession(options)), ...where }
  } catch (err) {
    return failure(err)
  }
  if (answer.state === "refused" || answer.state === "changed") return json(answer, 409)
  if (answer.state === "started") {
    // The session runs; what could not be written about it is said, not hidden.
    const unwritten: { ledger?: string; prepared?: string } = {}
    const by = await teamActorOf(req)
    const team: TeamAssignment = { id: answer.team?.id ?? body.team, name: answer.team?.name ?? null, source: "declared" }
    try {
      recordTeamChange(factoryDir(), {
        session: body.session,
        team,
        previous: null,
        by,
        // An agent that starts through a person's start_sessions grant says whose (jgwill/Miadi#1203).
        ...(seat.ok && seat.agent_of ? { on_behalf_of: { person_id: seat.agent_of.person_id, through: "agent of" as const } } : {}),
        started: { cwd: answer.cwd ?? body.cwd, launch: answer.launch ?? null, bypass: answer.bypass === true, remote: answer.remote === true, primer: answer.primer === true, ...(seat.other ? { account: where.account } : {}) },
      })
    } catch (err) {
      console.error("[tide/teams/sessions] started but the ledger line was not written", err)
      unwritten.ledger = "not written"
    }
    if (body.prepared) {
      try {
        markPreparedStarted(preparedDir(), body.prepared, { by, session: answer.session ?? body.session, pane: answer.pane ?? null, ...(seat.other ? { account: where.account } : {}) })
      } catch (err) {
        console.error("[tide/teams/sessions] started but the prepared record was not marked", err)
        unwritten.prepared = "not marked"
      }
    }
    return json({ ...answer, ...unwritten })
  }
  return json(answer)
}
