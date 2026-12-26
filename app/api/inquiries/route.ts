/**
 * GET /api/inquiries — every inquiry the signed-in person may read: connector records
 * (`inquiry:<uuid>`) and shelf folders (`inquiry-artefact:<folder>`), each with the id that opens it
 * at /inquiries/<id>, newest first. The read rules are the connector's (`lib/inquiries.ts`).
 * jgwill/Miadi#876.
 */

import { NextResponse } from "next/server"
import { resolveChronicleEnv } from "@miadi/inquiry-weave"
import { personAccess } from "@/lib/api-access"
import { listInquiries } from "@/lib/inquiries"
import { readLedger, readShelf, recordStatus, recordTitle } from "@/lib/research"
import { readerCircles } from "@/lib/research-shares"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request) {
  // Read as for a write: a cookie-signed admin keeps the tier that reads every folder, as /api/research does.
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json({ error: "sign_in", message: "Inquiries are read by a person: sign in at /me with your Miadi person token." }, { status: 401, headers: noStore })
  }
  const { id, name } = access.identity.person
  try {
    const listing = await listInquiries(
      { id, api_tier: access.tier },
      { ledger: readLedger(), shelf: await readShelf(), shelfRoot: resolveChronicleEnv().inquiryRoot, circles: () => readerCircles(id), status: (r) => recordStatus(r), title: recordTitle },
    )
    return NextResponse.json({ person: { id, name }, ...listing, read_at: new Date().toISOString() }, { headers: noStore })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
