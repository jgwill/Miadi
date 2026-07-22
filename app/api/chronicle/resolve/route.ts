/**
 * miadi-chronicle:// resolution API (v1).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §4.
 *
 *   GET /api/chronicle/resolve?uri=<url-encoded miadi-chronicle URI>
 *
 * The whole URI travels url-encoded inside `uri` so its #fragment survives
 * HTTP. A parseable-but-unknown episode is a 200 with resolved:false — a
 * broken reference is data, not a server error. Missing/invalid input is a
 * 400 carrying a usage document, so the endpoint describes itself.
 */

import { NextRequest, NextResponse } from "next/server"
import { getManifest } from "@/app/chronicle/lib/getManifest"
import { enrichManifest } from "@/app/chronicle/lib/inference"
import { parseMiadiChronicleUri } from "@/app/chronicle/lib/dsl"
import { resolveChronicleRef } from "@/app/chronicle/lib/resolveRef"

export const dynamic = "force-dynamic"

const USAGE = {
  usage: "GET /api/chronicle/resolve?uri=<url-encoded miadi-chronicle URI>",
  example:
    "/api/chronicle/resolve?uri=" +
    encodeURIComponent("miadi-chronicle://092/126?mood=soft#scene=river"),
  spec: "rispecs/miadi-chronicle-dsl/SPEC.md",
}

export async function GET(request: NextRequest) {
  const uri = request.nextUrl.searchParams.get("uri")
  if (!uri) {
    return NextResponse.json({ ok: false, error: "missing uri parameter", ...USAGE }, { status: 400 })
  }

  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: "not a valid miadi-chronicle URI", uri, ...USAGE },
      { status: 400 },
    )
  }

  // Missing/unreadable chronicle root degrades to an empty catalog: the URI
  // still parses, resolution reports resolved:false — data, not a 500.
  let entries: ReturnType<typeof enrichManifest> = []
  try {
    entries = enrichManifest(await getManifest())
  } catch {}
  const resolution = resolveChronicleRef(parsed, entries)

  return NextResponse.json({
    ok: true,
    uri: parsed.uri,
    parsed: {
      episodePath: parsed.episodePath,
      segments: parsed.segments,
      query: parsed.query,
      options: parsed.options,
      fragment: parsed.fragment ?? null,
    },
    resolution,
  })
}
