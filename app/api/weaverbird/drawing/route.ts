/**
 *   GET /api/weaverbird/drawing?address=<address>   a drawing kept in a repository or an episode, for an agent
 *
 * The agent's door to Weaverbird (rispecs/weaverbird/SPEC.md): with its own Miadi token, an
 * agent names a drawing by its rise:// address, pinned to a branch, `pull/<n>` or a commit, or
 * not pinned, and receives the drawing, its kind and where it was read, with the commit. A
 * drawing an episode keeps is named `miadi-chronicle://<episode>/diagrams/<file>` and comes with
 * its marks and the room's full-screen view (rispecs/shared-drawing/SPEC.md, phase 2). Either
 * address opens on the canvas at `open` (/weaverbird) for a person signed in at /me. `from`
 * says which: "repository" or "episode".
 *
 *   curl -H "Authorization: Bearer $MIADI_TOKEN" \
 *     "$MIADI/api/weaverbird/drawing?address=rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@feature/shorts-registration-spec"
 *
 * 401 without a token, 403 for a person who neither holds weaverbird_read nor reads the API,
 * 400 for an address that is not a drawing's, 404 for a drawing, ref, repository or episode that
 * is not there, not listed or hidden from the caller, 502 when GitHub does not answer.
 */

import { NextResponse } from "next/server"
import { requireWeaverbirdReader } from "@/lib/weaverbird/access"
import { openDrawing } from "@/lib/weaverbird/open"
import { ADDRESS_HINT } from "@/lib/weaverbird/repo-drawing"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const noStore = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request) {
  const gate = await requireWeaverbirdReader(request)
  if (gate.response) return gate.response
  const address = new URL(request.url).searchParams.get("address")?.trim()
  if (!address) return noStore({ error: "address is required", hint: ADDRESS_HINT }, 400)
  const result = await openDrawing(address, request)
  if (!result.ok) return noStore({ error: result.error, ...(result.hint ? { hint: result.hint } : {}), ...(result.checked ? { checked: result.checked } : {}), ...(result.room ? { room: result.room } : {}) }, result.status)
  return noStore({
    ...result.drawing,
    open: `/weaverbird?address=${encodeURIComponent(address)}`,
    read_by: { id: gate.identity.person.id, name: gate.identity.person.name },
  })
}
