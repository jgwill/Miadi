/**
 * GET /api/inquiries/{id} — one inquiry by its id: a record's uuid or `inquiry:<uuid>`, a folder's
 * trailing uuid, its name or `inquiry-artefact:<folder>`. It answers with the inquiry, what answers it
 * and the records that cite it, as the signed-in person may read them, and the connector's page base
 * for a record. An inquiry they may not read answers 404, as one that does not exist. jgwill/Miadi#876.
 */

import { NextResponse } from "next/server"
import { resolveChronicleEnv } from "@miadi/inquiry-weave"
import { personAccess } from "@/lib/api-access"
import { openInquiry } from "@/lib/inquiries"
import { readLedger, readShelf, recordPageBase, recordStatus, recordTitle } from "@/lib/research"
import { readerCircles } from "@/lib/research-shares"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: asked } = await context.params
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json({ error: "sign_in", message: "Inquiries are read by a person: sign in at /me with your Miadi person token." }, { status: 401, headers: noStore })
  }
  const { id } = access.identity.person
  try {
    const detail = await openInquiry(
      asked,
      { id, api_tier: access.tier },
      { ledger: readLedger(), shelf: await readShelf(), shelfRoot: resolveChronicleEnv().inquiryRoot, circles: () => readerCircles(id), status: (r) => recordStatus(r), title: recordTitle },
    )
    if (!detail) return NextResponse.json({ error: "not_found", message: "No inquiry by that id that you may read on this host." }, { status: 404, headers: noStore })
    return NextResponse.json({ ...detail, record_page_base: recordPageBase(), read_at: new Date().toISOString() }, { headers: noStore })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
