/**
 * /api/research/reports/{folder}/shares — whom a shelf folder is shared with, for its owner.
 *
 *   GET     every share recorded, withdrawn ones included (the owner, or the write tier)
 *   POST    { circle_id } or { person_id }: share it with a talking circle the owner sits in,
 *           or with one person. Every member of the circle, now or later, reads it while they sit
 *           in the circle; the person reads it until the share is withdrawn.
 *   DELETE  ?circle_id= or ?person_id=: withdraw that share. It stays in the record, withdrawn.
 *
 * Each change is written to the folder's .weave.yaml and committed and pushed in the shelf's
 * repository (@miadi/inquiry-weave shareResearchArtefact). Only the owner shares; anyone who
 * cannot read the folder gets 404, as if it did not exist. A new share answers with `notice`: the
 * person is told by email at the address on their record, a circle's members on the circle's page
 * (lib/research-shares noticeOfShare). jgwill/Miadi#1005.
 */

import { join } from "node:path"
import { NextResponse } from "next/server"
import { readArtefactWeave, resolveChronicleEnv, shareResearchArtefact, ShareRefusal } from "@miadi/inquiry-weave"
import { shelfAccess, shelfListing } from "@miadi/connector/research-shelf"
import { personAccess } from "@/lib/api-access"
import { publicUrl } from "@/lib/mail"
import { checkShareTarget, noticeOfShare, readerCircles } from "@/lib/research-shares"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }
const FOLDER = /^[\w.-]+$/
type Context = { params: Promise<{ artefact: string }> }

/** The signed-in person, the folder's weave, and whether they own it; a response when the request stops here. */
async function seat(request: Request, context: Context) {
  const { artefact } = await context.params
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) return { response: NextResponse.json({ error: "sign_in", message: "Sign in at /me to share a report." }, { status: 401, headers: noStore }) }
  const missing = { response: NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore }) }
  if (!FOLDER.test(artefact) || artefact.startsWith(".")) return missing
  const env = resolveChronicleEnv()
  const weave = await readArtefactWeave(join(env.inquiryRoot, artefact)).catch(() => undefined)
  const me = access.identity.person
  const owner = !!weave && weave.owner?.person_id === me.id
  if (!weave || (!owner && !shelfAccess(weave, { id: me.id, api_tier: access.tier, circles: await readerCircles(me.id).catch(() => []) }))) return missing
  return { access, artefact, weave, owner, env, me }
}

export async function GET(request: Request, context: Context) {
  const s = await seat(request, context)
  if ("response" in s) return s.response
  if (!s.owner && s.access.tier !== "write") return NextResponse.json({ error: "forbidden", message: "Whom a folder is shared with is its owner's to see." }, { status: 403, headers: noStore })
  return NextResponse.json({ artefact: s.artefact, owner: s.weave.owner, shares: s.weave.shares ?? [] }, { headers: noStore })
}

export async function POST(request: Request, context: Context) {
  const s = await seat(request, context)
  if ("response" in s) return s.response
  if (!s.owner) return NextResponse.json({ error: "forbidden", message: "Only the folder's owner shares it." }, { status: 403, headers: noStore })
  const body = (await request.json().catch(() => ({}))) as { circle_id?: unknown; person_id?: unknown }
  const checked = await checkShareTarget({ id: s.me.id, role: s.me.role }, body)
  if (!checked.ok) return NextResponse.json({ error: checked.error, message: checked.message }, { status: checked.status, headers: noStore })
  return change(s, checked.target, false, {
    episodePath: checked.episodePath,
    notice: () => noticeOfShare({ target: checked.target, email: checked.email, title: shelfListing(s.env.inquiryRoot, s.artefact, s.weave).title, by: s.me.name, link: publicUrl(request, `/research?report=${encodeURIComponent(s.artefact)}#shared`) }),
  })
}

export async function DELETE(request: Request, context: Context) {
  const s = await seat(request, context)
  if ("response" in s) return s.response
  if (!s.owner) return NextResponse.json({ error: "forbidden", message: "Only the folder's owner withdraws a share." }, { status: 403, headers: noStore })
  const q = new URL(request.url).searchParams
  const circle = q.get("circle_id")?.trim().replace(/^miadi-circle:(\/\/)?/, "")
  const person = q.get("person_id")?.trim()
  if (!!circle === !!person) return NextResponse.json({ error: "invalid_input", message: "Name one circle (?circle_id=) or one person (?person_id=)." }, { status: 400, headers: noStore })
  return change(s, circle ? { circle } : { person_id: person! }, true)
}

async function change(
  s: { artefact: string; env: ReturnType<typeof resolveChronicleEnv>; me: { id: string; name: string } },
  target: { circle: string; name?: string } | { person_id: string; name?: string },
  withdraw: boolean,
  options: { episodePath?: string; notice?: () => Promise<unknown> } = {},
) {
  try {
    const r = await shareResearchArtefact({ inquiryRoot: s.env.inquiryRoot, artefact: s.artefact, target, by: { person_id: s.me.id, name: s.me.name }, withdraw })
    const status = r.status === "shared" ? 201 : r.status === "not_shared" ? 404 : 200
    // Only a new share is announced; sharing again with whom it already reaches tells no one twice.
    const told = r.status === "shared" && options.notice ? await options.notice().catch((e: unknown) => ({ by: "email", sent: false, reason: e instanceof Error ? e.message : String(e) })) : undefined
    return NextResponse.json({ ...r, ...(told ? { notice: told } : {}), ...(options.episodePath ? { episode: { path: options.episodePath } } : {}) }, { status, headers: noStore })
  } catch (error) {
    if (error instanceof ShareRefusal) return NextResponse.json({ error: error.code, message: error.message }, { status: error.code === "forbidden" ? 403 : error.code === "not_found" ? 404 : 400, headers: noStore })
    return NextResponse.json({ error: "share_failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
