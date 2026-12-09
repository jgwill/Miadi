// GET /api/screenwalks/assets?kind=<kind>&custody=verified-retrievable|asserted|missing&audience=A|B|C&reusable=true
//
// Discover media across walks: the assets of every registration the caller may read, with their custody state, and
// whether each may be offered for reuse (and for which uses), or why not. A use outside an asset's consent stays
// discoverable and is refused when asked for. jgwill/Miadi#1240.
import { identityOf } from "@/lib/identity"
import { assetErrorResponse, manifestOf } from "@/lib/screenwalk-assets"
import { portalJson, readableRegistrations } from "@/lib/screenwalk-portal"
import {
  ASSET_KINDS,
  AUDIENCE_TYPES,
  CUSTODY_STATES,
  assetsAcross,
  type AssetKind,
  type AudienceType,
  type CustodyState,
} from "@/packages/episodic-memory-schema/src/screenwalk-assets"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return portalJson({ error: "unauthorized", message: "Sign in first, or send a Miadi token as Authorization: Bearer <token>." }, 401)
  const query = new URL(request.url).searchParams
  const kind = query.get("kind") || undefined
  const custody = query.get("custody") || undefined
  const audience = query.get("audience") || undefined
  const reusable = query.get("reusable")
  if (kind && !(ASSET_KINDS as readonly string[]).includes(kind)) return portalJson({ error: "bad_request", message: `kind is one of: ${ASSET_KINDS.join(", ")}.` }, 400)
  if (custody && !(CUSTODY_STATES as readonly string[]).includes(custody)) return portalJson({ error: "bad_request", message: `custody is one of: ${CUSTODY_STATES.join(", ")}.` }, 400)
  if (audience && !(AUDIENCE_TYPES as readonly string[]).includes(audience)) return portalJson({ error: "bad_request", message: `audience is one of: ${AUDIENCE_TYPES.join(", ")}.` }, 400)
  if (reusable && reusable !== "true" && reusable !== "false") return portalJson({ error: "bad_request", message: "reusable is true or false." }, 400)
  try {
    const now = new Date()
    const manifests = (await readableRegistrations(identity)).map((found) => manifestOf(found, undefined, now))
    return portalJson(
      assetsAcross(manifests, {
        ...(kind ? { kind: kind as AssetKind } : {}),
        ...(custody ? { custody: custody as CustodyState } : {}),
        ...(audience ? { audience: audience as AudienceType } : {}),
        ...(reusable === "true" ? { reusable: true } : {}),
      }),
    )
  } catch (error) {
    return assetErrorResponse(error)
  }
}
