import { requireApiAccess } from "@/lib/api-access"
/**
 * GET /api/mobile-payload — Returns the latest PDE mobile payload as JSON
 * GET /api/mobile-payload?format=markdown — Returns mobile-optimized markdown
 * GET /api/mobile-payload?format=actions — Returns just the action cards
 *
 * POST /api/mobile-payload — Ingest a STC JSONL string body, returns mobile payload
 *
 * Consumes .pde/ STC JSONL files and transforms them for mobile review.
 * Ref: jgwill/Miadi#180
 */

import { NextRequest, NextResponse } from "next/server"
import {
  parseSTCJsonl,
  stcToMobilePayload,
  mobilePayloadToMarkdown,
  findLatestPdePayload,
  type STCLine,
} from "@/lib/mobile-payload-consumer"
import { join } from "path"

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const format = request.nextUrl.searchParams.get("format") ?? "json"
    const pdeId = request.nextUrl.searchParams.get("pde_id")

    // Resolve STC file
    const baseDir = process.cwd()
    let stcPath: string | null = null

    if (pdeId) {
      // Look for specific PDE directory
      const { readdirSync, existsSync } = await import("fs")
      const pdeDir = join(baseDir, ".pde")
      if (existsSync(pdeDir)) {
        const match = readdirSync(pdeDir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name.includes(pdeId))
          .map((d) => d.name)[0]
        if (match) {
          const files = readdirSync(join(pdeDir, match)).filter((f: string) =>
            f.endsWith(".stc.jsonl")
          )
          if (files.length > 0) stcPath = join(pdeDir, match, files[0])
        }
      }
    } else {
      stcPath = findLatestPdePayload(baseDir)
    }

    if (!stcPath) {
      return NextResponse.json(
        { error: "No STC JSONL found in .pde/", hint: "POST a JSONL body instead" },
        { status: 404 }
      )
    }

    const lines = parseSTCJsonl(stcPath)
    const payload = stcToMobilePayload(lines)

    if (format === "markdown") {
      const md = mobilePayloadToMarkdown(payload)
      return new NextResponse(md, {
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
      })
    }

    if (format === "actions") {
      return NextResponse.json({
        chartId: payload.chartId,
        actions: payload.actions,
        decisions: payload.decisions,
        total: payload.actions.length,
        pending: payload.actions.filter((a) => !a.completed).length,
      })
    }

    return NextResponse.json(payload)
  } catch (error) {
    console.error("mobile-payload GET error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.text()
    if (!body.trim()) {
      return NextResponse.json({ error: "Empty body" }, { status: 400 })
    }

    const lines: STCLine[] = body
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l))

    const payload = stcToMobilePayload(lines)
    const format = request.nextUrl.searchParams.get("format")

    if (format === "markdown") {
      const md = mobilePayloadToMarkdown(payload)
      return new NextResponse(md, {
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
      })
    }

    return NextResponse.json(payload)
  } catch (error) {
    console.error("mobile-payload POST error:", error)
    return NextResponse.json({ error: "Invalid JSONL body" }, { status: 400 })
  }
}
