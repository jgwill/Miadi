import { requireApiAccess } from "@/lib/api-access"
import { loadSessionModels } from "@/lib/factory-models"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The models a session may start on, `{ models: [{ id, name }] }`, the preferred one first: the
 * kit's teams/models.json, read at each request (jgwill/Miadi#1338). Gate: the reader tier.
 */
export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  return NextResponse.json({ models: loadSessionModels() }, { headers: { "cache-control": "no-store" } })
}
