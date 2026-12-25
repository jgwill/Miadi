/**
 *   GET /api/chronicle/uncommitted
 *
 * What the chronicle checkout holds that is not committed yet: each file with since when, the host
 * account it belongs to, and the door or session that wrote it when one is known, then what is
 * committed and still to push (jgwill/Miadi#1229). A reading: nothing is committed, staged or locked.
 *
 * It names files of every episode, the community's included, so it takes what reading the API takes.
 */
import { NextResponse } from "next/server"
import { listUncommitted } from "@miadi/inquiry-weave"
import { requireApiAccess } from "@/lib/api-access"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    // Where the checkout lives on the host is not part of the answer, nor of what git said about it.
    const { gitRoot, ...report } = await listUncommitted(chronicleRoot())
    const said = (observed?: string) => observed?.replaceAll(gitRoot, "the checkout")
    return reply({
      ...report,
      files: report.files.map((file) => (file.owed ? { ...file, owed: { ...file.owed, observed: said(file.owed.observed) } } : file)),
      toPush: report.toPush.map((one) => ({ ...one, observed: said(one.observed) })),
    })
  } catch (error) {
    console.error("[chronicle/uncommitted]", error)
    return reply({ error: "not_read", message: "The chronicle's git checkout could not be read." }, 500)
  }
}
