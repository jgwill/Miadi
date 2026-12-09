// GET  /api/screenwalks/registrations/<id>/discoveries            the walk's discoveries, each with its state and history
//      ?format=events&since=<seq>                                    the log itself, from an event on (what a feed reads)
// POST /api/screenwalks/registrations/<id>/discoveries            capture one, mid-registration, in one call:
//      { wanted_action, tried, answered, kind?, description?, blocked_by?, discovered_by?, capacity?, agent?, expected_seq? }
//
// Iggy's Portal, the Discovery log: what the registering agent discovered mid-registration, things she wanted to do
// and could not, recorded when discovered and visible on the walk, not lost in a chat. jgwill/Miadi#1242.
import fs from "node:fs"
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import {
  DISCOVERY_STATES,
  SCREENWALK_DISCOVERY_FILE,
  captureDiscovery,
  discoveriesOf,
  type DiscoveryEvent,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return access.response
  const { found, rights } = access
  try {
    const events = readLog<DiscoveryEvent>(portalFile(found, SCREENWALK_DISCOVERY_FILE))
    const last_seq = events.length ? events[events.length - 1].seq : 0
    const query = new URL(request.url).searchParams
    if (query.get("format") === "events") {
      const since = Number(query.get("since") ?? 0) || 0
      return portalJson({ screenwalk: found.record.screenwalk, last_seq, events: events.filter((e) => e.seq > since) })
    }
    const discoveries = discoveriesOf(events, found.record.screenwalk)
    const counts = Object.fromEntries(DISCOVERY_STATES.map((s) => [s, discoveries.filter((d) => d.state === s).length]))
    return portalJson({
      screenwalk: found.record.screenwalk,
      reference: found.record.reference,
      revision: found.record.revision,
      last_seq,
      counts,
      open: discoveries.filter((d) => d.state === "new" || d.state === "triaged").length,
      discoveries,
      rights: { steward: rights.steward, reviewer: rights.reviewer, registrant: rights.registrant },
    })
  } catch (error) {
    return portalErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: true })
  if (access.response) return access.response
  const { identity, found } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { wanted_action, tried, answered, kind?, description? }." }, 400)
  const file = portalFile(found, SCREENWALK_DISCOVERY_FILE)
  let event: DiscoveryEvent
  try {
    // Read, check and append with no await between them: two captures in one process cannot take the same id.
    const events = readLog<DiscoveryEvent>(file)
    event = captureDiscovery(events, { screenwalk: found.record.screenwalk, revision: found.record.revision }, body, actContext(identity, body))
    appendLog(file, [event])
  } catch (error) {
    return portalErrorResponse(error)
  }
  const discovery = discoveriesOf(readLog<DiscoveryEvent>(file), found.record.screenwalk).find((d) => d.id === event.discovery)
  const landing = fs.existsSync(file)
    ? await landPortal([file], `screenwalk ${found.record.screenwalk}: discovery ${event.discovery} captured by ${event.by.name}`, 1242)
    : { state: "owed" as const, observed: "the log file is missing after the write" }
  return portalJson({ discovery, event, landing }, 201)
}
