// GET /api/screenwalks/discoveries?state=open|new|triaged|resolved|wont-fix|all&kind=<kind>
//
// What agents are hitting, across walks: the discoveries of every registration the caller may read, counted by kind.
// Open (new or triaged) by default. Recurring schema-gap discoveries are the evidence base for a schema change.
// jgwill/Miadi#1242.
import { identityOf } from "@/lib/identity"
import { portalErrorResponse, portalFile, portalJson, readLog, readableRegistrations } from "@/lib/screenwalk-portal"
import {
  DISCOVERY_KINDS,
  DISCOVERY_STATES,
  SCREENWALK_DISCOVERY_FILE,
  discoveriesOf,
  discoveryAggregate,
  type DiscoveryEvent,
  type DiscoveryKind,
  type DiscoveryState,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return portalJson({ error: "unauthorized", message: "Sign in first, or send a Miadi token as Authorization: Bearer <token>." }, 401)
  const query = new URL(request.url).searchParams
  const state = query.get("state") ?? "open"
  const kind = query.get("kind") ?? undefined
  if (state !== "open" && state !== "all" && !(DISCOVERY_STATES as readonly string[]).includes(state)) {
    return portalJson({ error: "bad_request", message: `state is open, all, or one of: ${DISCOVERY_STATES.join(", ")}.` }, 400)
  }
  if (kind && !(DISCOVERY_KINDS as readonly string[]).includes(kind)) return portalJson({ error: "bad_request", message: `kind is one of: ${DISCOVERY_KINDS.join(", ")}.` }, 400)
  try {
    const walks = (await readableRegistrations(identity)).map((found) => ({
      screenwalk: found.record.screenwalk,
      discoveries: discoveriesOf(readLog<DiscoveryEvent>(portalFile(found, SCREENWALK_DISCOVERY_FILE)), found.record.screenwalk),
    }))
    const aggregate = discoveryAggregate(walks, { state: state as DiscoveryState | "open" | "all", ...(kind ? { kind: kind as DiscoveryKind } : {}) })
    return portalJson({ ...aggregate, items: aggregate.items.map(({ history, ...d }) => ({ ...d, events: history.length })) })
  } catch (error) {
    return portalErrorResponse(error)
  }
}
