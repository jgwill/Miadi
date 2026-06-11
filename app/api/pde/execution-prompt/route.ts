/**
 * POST /api/pde/execution-prompt
 * Prepare a QMD-grounded prompt packet for a downstream execution layer.
 *
 * Body:
 *   {
 *     prompt: string,
 *     decomposition?: StoredDecomposition,
 *     qmdDocuments?: PdeQmdDocument[],
 *     resolvedAmbiguities?: Record<string, string>,
 *     additionalContext?: string[]
 *   }
 */

import { NextRequest, NextResponse } from "next/server"
import { trace } from "@/lib/tracer"
import { preparePdeExecutionPrompt } from "@/lib/pde/execution-prompt"
import type { PdeQmdDocument, StoredDecomposition } from "@/lib/pde-types"

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  const expectedToken = process.env.THREEWAY_EH_TOKEN || process.env.EH_TOKEN
  if (!expectedToken) {
    console.warn("Auth token not configured, skipping auth in non-production")
    return process.env.NODE_ENV !== "production"
  }
  return token === expectedToken
}

export async function POST(request: NextRequest) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const body = await request.json()
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : ""

    if (!prompt) {
      return NextResponse.json(
        { error: "Bad Request", message: "prompt is required" },
        { status: 400 },
      )
    }

    const qmdDocuments = Array.isArray(body.qmdDocuments)
      ? (body.qmdDocuments as PdeQmdDocument[]).filter((document) => typeof document?.excerpt === "string")
      : []

    const packet = preparePdeExecutionPrompt({
      prompt,
      decomposition: body.decomposition as StoredDecomposition | undefined,
      qmdDocuments,
      resolvedAmbiguities:
        body.resolvedAmbiguities && typeof body.resolvedAmbiguities === "object"
          ? body.resolvedAmbiguities
          : undefined,
      additionalContext: Array.isArray(body.additionalContext) ? body.additionalContext : undefined,
    })

    trace("pde.execution_prompt.prepared", {
      hasDecomposition: !!body.decomposition,
      qmdDocumentCount: qmdDocuments.length,
      ambiguityCount: packet.ambiguities.length,
    })

    return NextResponse.json(packet)
  } catch (error) {
    console.error("Error preparing PDE execution prompt:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
