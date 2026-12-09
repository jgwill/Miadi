// GET  /api/screenwalks/registrations/<id>/assets            the walk's asset manifest: every medium it holds or owes, each
//      with its miadi-media: address when its digest is known, source, version, contributors, consent, custody state,
//      retrieval and reuse
//      ?format=events&since=<seq>                            the asset log itself, from an event on (what a feed reads)
// POST /api/screenwalks/registrations/<id>/assets            declare an asset the registration does not hold (a spoken
//      report, a Short, a data sheet, a narration):
//      { kind, label, source: { cited, revision?, start?, end?, at?, parent? }, ref?, digest?, bytes?, mime?, seconds?,
//        version?: { derived_from?, supersedes?, generated_by?, generation_log? }, publication?: { surface, id, read_back? },
//        custody?: [{ provider: host | dropbox | r2, holder, note? }], contributors?: [{ name, kind?, seat?, capacity? }],
//        asserted_by?, capacity?, agent?, expected_seq? }
//
// Iggy's Portal, the asset manifest (jgwill/Miadi#1240). The custody state is verified retrievable, asserted (not yet
// verified) or missing, and only the first may be offered for reuse. Nothing is put or fetched here: the media provider
// is held (jgwill/Miadi#1218). The video, transcript, segment map and testimonies are rendered from the registration.
import fs from "node:fs"
import { assetErrorResponse, assetLogFile, manifestOf, readAssetLog } from "@/lib/screenwalk-assets"
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalJson } from "@/lib/screenwalk-portal"
import { assetOf, declareAsset, type AssetEvent } from "@/packages/episodic-memory-schema/src/screenwalk-assets"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return access.response
  const { found, rights } = access
  try {
    const events = readAssetLog(found)
    const query = new URL(request.url).searchParams
    if (query.get("format") === "events") {
      const since = Number(query.get("since") ?? 0) || 0
      const last_seq = events.length ? events[events.length - 1].seq : 0
      return portalJson({ screenwalk: found.record.screenwalk, last_seq, events: events.filter((e) => e.seq > since) })
    }
    return portalJson({ ...manifestOf(found, events), rights: { steward: rights.steward, reviewer: rights.reviewer, registrant: rights.registrant } })
  } catch (error) {
    return assetErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: true })
  if (access.response) return access.response
  const { identity, found } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { kind, label, source: { cited } }." }, 400)
  const file = assetLogFile(found)
  let event: AssetEvent
  try {
    // Read, check and append with no await between them: two declarations in one process cannot take the same id.
    const events = readAssetLog(found)
    event = declareAsset(events, found.record, body, actContext(identity, body), manifestOf(found, events))
    appendLog(file, [event])
  } catch (error) {
    return assetErrorResponse(error)
  }
  const events = readAssetLog(found)
  const asset = assetOf(manifestOf(found, events), events, event.asset)
  const landing = fs.existsSync(file)
    ? await landPortal([file], `screenwalk ${found.record.screenwalk}: asset ${event.asset} (${event.data.kind}) declared by ${event.by.name}`, 1240)
    : { state: "owed" as const, observed: "the log file is missing after the write" }
  return portalJson({ asset, event, landing }, 201)
}
