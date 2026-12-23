// GET  /api/screenwalks/registrations/<id>/followups/<followup>   one follow-up, its state and its history
// POST /api/screenwalks/registrations/<id>/followups/<followup>   one act on it, { act, ..., capacity?, agent?, expected_seq? }:
//      confirm   candidate → open, a named confirmation
//      claim     open | reopened → claimed;  release (reason?) → open;  start  claimed → in_progress
//      note      { text };  route { route: { kind, ref, note? } }
//      block     { discoveries: ["d-<n>"] } → blocked, linked on the discovery's history too
//      unblock   { discovery, reason } (resolving the discovery unblocks it by itself)
//      evidence  { evidence: [{ kind, ref, note?, read_back? }] }
//      contribute { evidence? } → contributed: evidence exists, NOT completion
//      verify    { method: registry-read-back | watch-page | listening | file-check, note?, same_as_contributor? } → verified
//      done      { evidence? } verified → done, done_by and done_at from the act
//      decline   { reason };  supersede { link };  reopen { reason }
//      rule      { outcome, words, decision_id? }: a person says what the take-up model's answer should have been
// On a walk whose follow-ups are born at registration, an agent confirms only what an agent can take (take_up.standing).
// The claimant acts on their own claim (release, start, contribute); a steward may act on any. jgwill/Miadi#1241.
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import { rulingToLedger, takeUpCovers } from "@/lib/follow-up-take-up"
import {
  SCREENWALK_DISCOVERY_FILE,
  SCREENWALK_FOLLOWUP_FILE,
  followUpAct,
  followUpsOf,
  type DiscoveryEvent,
  type FollowUpEvent,
  type TakeUpRuling,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string; followup: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id, followup } = await params
  const access = await portalAccess(request, id, { write: false })
  if (access.response) return access.response
  try {
    const found = access.found
    const fid = decodeURIComponent(followup)
    const one = followUpsOf(readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE)), found.record.screenwalk).find((f) => f.id === fid)
    if (!one) return portalJson({ error: "not_found", message: `No follow-up ${fid} in this walk's log.` }, 404)
    return portalJson({ followup: one })
  } catch (error) {
    return portalErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const { id, followup } = await params
  const access = await portalAccess(request, id, { write: true })
  if (access.response) return access.response
  const { identity, found, rights } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { act, ... }." }, 400)
  const file = portalFile(found, SCREENWALK_FOLLOWUP_FILE)
  const dfile = portalFile(found, SCREENWALK_DISCOVERY_FILE)
  const fid = decodeURIComponent(followup)
  let result: ReturnType<typeof followUpAct>
  try {
    const events = readLog<FollowUpEvent>(file)
    const discoveries = readLog<DiscoveryEvent>(dfile)
    result = followUpAct(events, fid, body, actContext(identity, body), { discoveries, steward: rights.steward, takeUpDecides: takeUpCovers(found.record) })
    appendLog(file, result.events)
    appendLog(dfile, result.discoveryEvents)
  } catch (error) {
    return portalErrorResponse(error)
  }
  const one = followUpsOf(readLog<FollowUpEvent>(file), found.record.screenwalk).find((f) => f.id === fid)
  const event = result.events[0]
  if (event.event === "take-up-ruled") rulingToLedger(found.record, fid, event.data as unknown as TakeUpRuling, event.by, event.at)
  const files = result.discoveryEvents.length ? [file, dfile] : [file]
  const landing = await landPortal(files, `screenwalk ${found.record.screenwalk}: follow-up ${fid} ${event.event} by ${event.by.name}`, 1241)
  return portalJson({ followup: one, events: result.events, discovery_events: result.discoveryEvents, landing })
}
