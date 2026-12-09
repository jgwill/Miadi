// GET  /api/screenwalks/registrations/<id>/assets/<asset>    one asset of the walk's manifest, with its history
// POST /api/screenwalks/registrations/<id>/assets/<asset>    one act on it, { act, ..., capacity?, agent?, expected_seq? }:
//      verify-custody     the factory reads the bytes it holds on this host and checks their digest → verified, or lost
//      assert-custody     { provider, holder, digest?, asserted_by?, note? } → a custodian is named, not yet verified
//      custody-lost       { provider, holder, note } → that custodian no longer holds it
//      contributor        { name, kind?, seat?, capacity? }
//      consent            { agreed_by, scopes: [short-form | portal-listening | episode-reuse | stream | embed],
//                           audiences?: [A | B | C], evidence, note? }   evidence names where the agreement is recorded
//      withdraw-consent   { agreed_by, reason }
//      request            { kind: takedown | re-cut, requested_by?, reason };  settle-request { request, outcome, note? }
//      supersede          { by: <asset id> }
//      reuse              { use, into, audience?, note? } → a new contribution relates back (reuses → asset); refused,
//                         with the reasons, unless custody is verified retrievable and every contributor's agreement covers it
//      note               { text }
// Asset ids: video, transcript, segment-map, testimony-<uuid>, spoken-report-r<n> (owed), a-<n> (declared).
// jgwill/Miadi#1240.
import fs from "node:fs"
import { assetErrorResponse, assetLogFile, checkCustody, manifestOf, readAssetLog } from "@/lib/screenwalk-assets"
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalJson } from "@/lib/screenwalk-portal"
import { assetAct, assetOf, custodyChecked, type AssetEvent } from "@/packages/episodic-memory-schema/src/screenwalk-assets"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string; asset: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id, asset } = await params
  const access = await portalAccess(request, id, { write: false })
  if (access.response) return access.response
  try {
    const aid = decodeURIComponent(asset)
    const events = readAssetLog(access.found)
    const one = assetOf(manifestOf(access.found, events), events, aid)
    if (!one) return portalJson({ error: "not_found", message: `No asset ${aid} in this walk's manifest.` }, 404)
    return portalJson({ asset: one })
  } catch (error) {
    return assetErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const { id, asset } = await params
  const access = await portalAccess(request, id, { write: true })
  if (access.response) return access.response
  const { identity, found } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { act, ... }." }, 400)
  const aid = decodeURIComponent(asset)
  const file = assetLogFile(found)
  let event: AssetEvent
  try {
    const ctx = actContext(identity, body)
    if (body.act === "verify-custody") {
      if (!manifestOf(found).assets.some((a) => a.id === aid)) return portalJson({ error: "not_found", message: `No asset ${aid} in this walk's manifest.` }, 404)
      const result = await checkCustody(found, aid)
      const events = readAssetLog(found)
      event = custodyChecked(events, manifestOf(found, events), aid, result, ctx)
    } else {
      const events = readAssetLog(found)
      event = assetAct(events, manifestOf(found, events), aid, body, ctx)
    }
    appendLog(file, [event])
  } catch (error) {
    return assetErrorResponse(error)
  }
  const events = readAssetLog(found)
  const one = assetOf(manifestOf(found, events), events, aid)
  const landing = fs.existsSync(file)
    ? await landPortal([file], `screenwalk ${found.record.screenwalk}: asset ${aid} ${event.event} by ${event.by.name}`, 1240)
    : { state: "owed" as const, observed: "the log file is missing after the write" }
  return portalJson({ asset: one, event, landing })
}
