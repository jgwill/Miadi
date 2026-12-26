import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { NextRequest, NextResponse } from "next/server"
import { COMPANION_SEATS, seatLabel } from "@miadi/companion-ui/seat"
import { resolveEpisode } from "@miadi/inquiry-weave"
import { openCompanion, TideError } from "@miadi/tide"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { episodeOpensTo, personFor, placeForCompanion, startableCompanions } from "@/lib/companion-place"
import { loadSessionModels } from "@/lib/factory-models"
import { identityOf } from "@/lib/identity"
import { isSessionModel } from "@/lib/tide-team-session"

/**
 * Open an episode's companion seat from the cockpit (jgwill/Miadi#714).
 *
 * Body:
 *   episode   episode number or vessel folder name     required, unless a ceremony is named
 *   ceremony  the ceremony the seat takes its place    optional, default the episode's root
 *             in, by its whole id (jgwill/Miadi#1197)   ceremony, which tide finds
 *   seat      companion seat key, default "mia"        optional
 *   archive   the person's word to rename the existing optional, default false
 *             session -arch-<yyMMddHHmm> and open a new one
 *   model     a model /api/tide/models lists            optional, default the launcher's own
 *   codeMode  start the agent in Code Mode               optional, default false
 *   run       act; without it the answer is the plan    optional, default false
 *
 * The cockpit always asks without `run` first and shows the plan, then sends the
 * same body with `run` when the person presses Run.
 *
 * Nothing opens on an episode alone. An episode with no root ceremony is refused (409) with
 * the reason and the way forward. In a ceremony other than the root, the companion's
 * conversation is the asking person's own, opened in their name (lib/companion-place.ts).
 *
 * Gate: the writer tier, or a named person arriving over the Tailscale service,
 * as `app/api/tide/steer` accepts. This route is pressed by a person on the
 * `/tide` page, often from a phone, and carrying a writer token there is how that
 * token leaked on 2026-07-29. Opening a seat starts an agent with permissions
 * bypassed in a tmux session, so the gate runs before the body is read.
 *
 * A person an administrator gave "Start <companion>" passes too (jgwill/Miadi#1427), for that companion, in an
 * episode their seat in its Root Circle opens, or in a ceremony that opens to them. They archive no session:
 * the one that runs may be answering somebody else.
 *
 * Answers: 200 with the plan, or the steps taken (`exitCode` 0, or 3 when done
 * with warnings); 409 when tide refused (`exitCode` 4: another seat listens, the
 * seat to archive still listens, the pane runs something else, or the episode has no
 * root ceremony) or when the ceremony named cannot hold a companion; 423 when tide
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
function exitTwo(output: string): { status: number; error: string } {
  const usage = /^Error: (.+)$/m.exec(output)
  if (usage) return { status: 400, error: usage[1].trim() }
  if (/interactive local terminal/.test(output)) {
    return { status: 423, error: "tide will not run without a terminal: the server lacks TIDE_ALLOW_NON_INTERACTIVE_RUN=1" }
  }
  if (/ACTIVE_CONTROLLER/.test(output)) return { status: 423, error: "tide is in observer mode. On gaia run: tide mode controller" }
  return { status: 502, error: output.trim() || "tide exited 2 and said nothing" }
}

/** GET — may this caller open a companion's seat, and which ones? The gate of POST, asked by a page before it draws the door. */
export async function GET(req: NextRequest) {
  const { companions } = await startableCompanions(req)
  return NextResponse.json({ open: companions.length > 0, companions }, { headers: { "cache-control": "no-store" } })
}

/** What a writer passes, as before the permissions: their hold on the factory's account, then the writer tier. Null admits. */
async function writerDenied(req: NextRequest): Promise<Response | null> {
  // A companion seat is a session in the factory's own account: what the person holds there comes first (jgwill/Miadi#1165).
  const seat = await factorySeatDenied(req, "write")
  if (seat) return seat
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  if (await isAuthorizedWriter(req)) return null
  return NextResponse.json(
    { error: "Unauthorized", message: "Opening a companion seat needs your Miadi identity on the tailnet or a writer token" },
    { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
  )
}

export async function POST(req: NextRequest) {
  const starts = await startableCompanions(req)
  const given = starts.by === "given" && starts.companions.length > 0
  if (!given) {
    const denied = await writerDenied(req)
    if (denied) return denied
  }

  let body: { episode?: unknown; ceremony?: unknown; seat?: unknown; archive?: unknown; run?: unknown; model?: unknown; codeMode?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const named = typeof body.episode === "number" ? String(body.episode) : body.episode
  const ceremony = body.ceremony === undefined || body.ceremony === null || body.ceremony === "" ? undefined : body.ceremony
  if (ceremony !== undefined && typeof ceremony !== "string") {
    return NextResponse.json({ error: "ceremony must be a ceremony's id" }, { status: 400 })
  }
  if (ceremony === undefined ? typeof named !== "string" || !named.trim() : named !== undefined && typeof named !== "string") {
    return NextResponse.json({ error: "episode (number or vessel folder) or ceremony (its id) is required" }, { status: 400 })
  }
  if (body.seat !== undefined && typeof body.seat !== "string") {
    return NextResponse.json({ error: "seat must be a string" }, { status: 400 })
  }
  if (given) {
    const companion = body.seat ?? COMPANION_SEATS[0]!
    if (!starts.companions.includes(companion as string)) {
      return NextResponse.json({ error: `You may not start ${seatLabel(String(companion))}. An administrator gives "Start ${seatLabel(String(companion))}" in /admin.` }, { status: 403 })
    }
    if (body.archive === true) return NextResponse.json({ error: "Only an administrator archives a companion's session" }, { status: 403 })
  }
  // A model of the list the cockpit offers (lib/factory-models.ts), or the launcher's own (jgwill/Miadi#1082).
  const model = body.model === undefined || body.model === null || body.model === "" ? undefined : body.model
  const models = loadSessionModels()
  if (model !== undefined && !isSessionModel(model, models)) {
    return NextResponse.json({ error: `model is one of ${models.map((m) => m.id).join(", ")}, or absent for the launcher's own` }, { status: 400 })
  }

  let episode = typeof named === "string" ? named.trim() : ""
  let place: { ceremony?: string; person?: string } = {}
  try {
    // Without a ceremony the wheel is asked only for the person's name, and a wheel that is away does not hold the seat.
    const identity = await identityOf(req).catch((err) => { if (ceremony !== undefined) throw err; return null })
    if (ceremony !== undefined) {
      const answer = await placeForCompanion(identity, ceremony, episode || undefined, chronicleRoot())
      if ("error" in answer) return NextResponse.json({ error: answer.error }, { status: answer.status })
      episode = answer.episode
      place = { ceremony: answer.ceremony }
    } else if (given) {
      const folder = await resolveEpisode(chronicleRoot(), episode).then((e) => e.name, () => null)
      if (!folder || !(await episodeOpensTo(identity, folder))) {
        return NextResponse.json({ error: "This episode's Root Circle is not open to you: you start a companion in an episode where you have a seat" }, { status: 403 })
      }
      episode = folder
    }
    const person = personFor(identity)
    if (person) place.person = person
  } catch (err) {
    return NextResponse.json({ error: `The medicine wheel did not answer: ${err instanceof Error ? err.message : String(err)}` }, { status: 502 })
  }

  try {
    const result = await openCompanion({
      episode,
      ...place,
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
    const refusal = result.exitCode === 4 && result.plan?.refusal ? { message: result.plan.refusal } : {}
    return NextResponse.json({ ...result, ...refusal }, { status: STATUS_BY_EXIT[result.exitCode] ?? 502 })
  } catch (err) {
    if (err instanceof TideError && err.kind === "unknown") {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
