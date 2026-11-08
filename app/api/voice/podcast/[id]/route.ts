import { NextRequest, NextResponse } from "next/server"
import { sessionTeams } from "@miadi/tide"
import { requireApiAccess } from "@/lib/api-access"
import { factoryDir } from "@/lib/factory-review-ready"
import { podcastsDir, readPodcast } from "@/lib/podcast-requests"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * One podcast request as its files say it is, and whether its terminal still runs: started, handoff
 * (Jev said which files to read), written, published (with `listen`), failed or refused. The gate is
 * the list's, in ../route.ts, where the request is described. jgwill/Miadi#920.
 */
export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied
  const { id } = await context.params
  const view = readPodcast(podcastsDir(factoryDir()), id, process.env.MIADI_PUBLIC_URL?.trim() || "https://miadi.sanctuaireagentique.com")
  if (!view) return NextResponse.json({ error: "Not Found", message: "No podcast request answers to that id" }, { status: 404, headers: { "cache-control": "no-store" } })
  const name = view.terminal?.session
  const terminal_live = name ? await sessionTeams().then((live) => live.some((s) => s.session === name)).catch(() => null) : false
  return NextResponse.json({ ...view, terminal_live }, { headers: { "cache-control": "no-store" } })
}
