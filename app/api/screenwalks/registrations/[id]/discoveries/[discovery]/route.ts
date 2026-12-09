// GET  /api/screenwalks/registrations/<id>/discoveries/<discovery>   one discovery, its state and its history
// POST /api/screenwalks/registrations/<id>/discoveries/<discovery>   one act on it, { act, ..., capacity?, agent?, expected_seq? }:
//      triage   { outcome: routed | accepted-limitation | needs-decision, severity: low | medium | high,
//                 suggested_route: { kind, ref, note? }, note?, question? and trigger? (for needs-decision) }
//      route    { route: { kind, ref, note? } }
//      note     { text }
//      resolve  { link, note? }
//      wont-fix { reason }
//
// Resolving a discovery unblocks the follow-ups it blocks: an `unblocked` event on each of them and one on the
// discovery (jgwill/Miadi#1241).
//
// A needs-decision item names the six-trigger gate's trigger it meets (deletion, credential, name, money,
// someone-elses-repository, outside-audience) or none. The trigger is recorded; the decision is not ruled here.
// jgwill/Miadi#1242.
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import {
  SCREENWALK_DISCOVERY_FILE,
  SCREENWALK_FOLLOWUP_FILE,
  discoveriesOf,
  discoveryAct,
  unblockOnResolve,
  type DiscoveryEvent,
  type FollowUpEvent,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string; discovery: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id, discovery } = await params
  const access = await portalAccess(request, id, { write: false })
  if (access.response) return access.response
  try {
    const found = access.found
    const one = discoveriesOf(readLog<DiscoveryEvent>(portalFile(found, SCREENWALK_DISCOVERY_FILE)), found.record.screenwalk).find((d) => d.id === decodeURIComponent(discovery))
    if (!one) return portalJson({ error: "not_found", message: `No discovery ${discovery} in this walk's log.` }, 404)
    return portalJson({ discovery: one })
  } catch (error) {
    return portalErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const { id, discovery } = await params
  const access = await portalAccess(request, id, { write: true })
  if (access.response) return access.response
  const { identity, found } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { act, ... }." }, 400)
  const file = portalFile(found, SCREENWALK_DISCOVERY_FILE)
  const did = decodeURIComponent(discovery)
  const ffile = portalFile(found, SCREENWALK_FOLLOWUP_FILE)
  let event: DiscoveryEvent
  let unblocked: FollowUpEvent[] = []
  try {
    const events = readLog<DiscoveryEvent>(file)
    const ctx = actContext(identity, body)
    event = discoveryAct(events, did, body, ctx)
    const cascade = event.event === "resolved" ? unblockOnResolve(readLog<FollowUpEvent>(ffile), [...events, event], did, ctx) : { events: [], discoveryEvents: [] }
    appendLog(file, [event, ...cascade.discoveryEvents])
    appendLog(ffile, cascade.events)
    unblocked = cascade.events
  } catch (error) {
    return portalErrorResponse(error)
  }
  const one = discoveriesOf(readLog<DiscoveryEvent>(file), found.record.screenwalk).find((d) => d.id === did)
  const subject = `screenwalk ${found.record.screenwalk}: discovery ${did} ${event.event} by ${event.by.name}${unblocked.length ? `, unblocking ${unblocked.map((e) => e.followup).join(", ")}` : ""}`
  const landing = await landPortal(unblocked.length ? [file, ffile] : [file], subject, unblocked.length ? 1241 : 1242)
  return portalJson({ discovery: one, event, unblocked: unblocked.map((e) => e.followup), landing })
}
