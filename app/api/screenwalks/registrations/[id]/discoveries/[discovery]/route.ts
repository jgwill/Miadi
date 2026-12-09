// GET  /api/screenwalks/registrations/<id>/discoveries/<discovery>   one discovery, its state and its history
// POST /api/screenwalks/registrations/<id>/discoveries/<discovery>   one act on it, { act, ..., capacity?, agent?, expected_seq? }:
//      triage   { outcome: routed | accepted-limitation | needs-decision, severity: low | medium | high,
//                 suggested_route: { kind, ref, note? }, note?, question? and trigger? (for needs-decision) }
//      route    { route: { kind, ref, note? } }
//      note     { text }
//      resolve  { link, note? }
//      wont-fix { reason }
//
// A needs-decision item names the six-trigger gate's trigger it meets (deletion, credential, name, money,
// someone-elses-repository, outside-audience) or none. The trigger is recorded; the decision is not ruled here.
// jgwill/Miadi#1242.
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import { SCREENWALK_DISCOVERY_FILE, discoveriesOf, discoveryAct, type DiscoveryEvent } from "@/packages/episodic-memory-schema/src/screenwalk-portal"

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
  let event: DiscoveryEvent
  try {
    const events = readLog<DiscoveryEvent>(file)
    event = discoveryAct(events, did, body, actContext(identity, body))
    appendLog(file, [event])
  } catch (error) {
    return portalErrorResponse(error)
  }
  const one = discoveriesOf(readLog<DiscoveryEvent>(file), found.record.screenwalk).find((d) => d.id === did)
  const landing = await landPortal([file], `screenwalk ${found.record.screenwalk}: discovery ${did} ${event.event} by ${event.by.name}`, 1242)
  return portalJson({ discovery: one, event, landing })
}
