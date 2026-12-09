// GET /api/screenwalks/registrations/<id>/audience?type=B      what a Type B reader (learners and witnesses) sees of the walk
// GET /api/screenwalks/registrations/<id>/audience?type=C      what a Type C reader (contributing audience) sees of the walk
//     &contributor=<name>[&contributor_id=<wheel id>]          whose own part to show
//     &confirmed=preview                                       the walk-by-walk confirmation, previewed (none is recorded yet)
// Type A has no route: a public Portal rendering is Guillaume's decision per walk, and A-HOLD stands (jgwill/Miadi#1243).
//
// Iggy's Portal, audience projections. Each answer is a view built by allow-list over the walk's registration, its
// follow-up log and its asset manifest (packages/episodic-memory-schema/src/screenwalk-audience.ts), never the record,
// a log or the manifest itself.
// No record names a Type B reader or confirms a Type C contributor yet (HELD, listed in the answer's `held`): the walk's
// makers (a steward, a reviewer, the registrant) read the projections as a preview, marked so. Anyone else signed in
// gets 404, as the registry answers; no token gets 401. Type labels come from MIADI_PORTAL_AUDIENCE_LABELS (JSON,
// keys A, B, C), the issue's words when unset. jgwill/Miadi#1243, parent jgwill/Miadi#1239.
import { manifestOf } from "@/lib/screenwalk-assets"
import { portalAccess, portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import { SCREENWALK_FOLLOWUP_FILE, followUpsOf, type FollowUpEvent } from "@/packages/episodic-memory-schema/src/screenwalk-portal"
import { AUDIENCE_HELD, audienceLabels, contributorView, witnessManifest, witnessView, type ManifestPart } from "@/packages/episodic-memory-schema/src/screenwalk-audience"
import type { ScreenwalkRegistration } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const query = new URL(request.url).searchParams
  const type = (query.get("type") ?? "B").trim().toUpperCase()
  if (type === "A") {
    return portalJson(
      {
        error: "no_public_route",
        message: "Type A is a projection function and its tests only. A public Portal rendering is Guillaume's decision per walk, and A-HOLD stands (jgwill/Miadi#1243).",
      },
      404,
    )
  }
  if (type !== "B" && type !== "C") return portalJson({ error: "bad_request", message: "type is B (learners and witnesses) or C (contributing audience)." }, 400)

  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return access.response
  const { identity, found, rights } = access
  try {
    const followups = followUpsOf(readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE)), found.record.screenwalk)
    const labels = audienceLabels(process.env.MIADI_PORTAL_AUDIENCE_LABELS)
    // The asset manifest as the manifest door reads it (jgwill/Miadi#1240). A manifest that cannot be read is said so.
    let manifest: ManifestPart
    try {
      manifest = witnessManifest(manifestOf(found))
    } catch (error) {
      manifest = { state: "held", note: `The asset manifest could not be read: ${(error as Error).message}` }
    }
    const record = found.record as ScreenwalkRegistration
    const contributorName = query.get("contributor")?.trim()
    const contributorId = query.get("contributor_id")?.trim()
    const projection =
      type === "B"
        ? witnessView(record, { followups, labels, manifest })
        : contributorView(record, {
            followups,
            labels,
            manifest,
            contributor: contributorName ? { name: contributorName.slice(0, 120), ...(contributorId ? { id: contributorId.slice(0, 120) } : {}) } : null,
            confirmed: query.get("confirmed") === "preview" ? { by: "preview: no confirmation is recorded", at: new Date().toISOString() } : null,
          })
    const held = rights.steward ? "steward" : rights.reviewer ? "reviewer" : "registrant"
    return portalJson({
      preview: true,
      reader: { name: identity.person.name, rights: held },
      note: `No record names a Type ${type} reader yet. You hold this walk's portal rights (${held}), so you read what a Type ${type} reader would see.`,
      projection,
      held: AUDIENCE_HELD,
    })
  } catch (error) {
    return portalErrorResponse(error)
  }
}
