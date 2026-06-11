/**
 * POST /api/pde/execution-prompt
 * Prepare a QMD-grounded prompt packet for a downstream execution layer.
 *
 * Body:
 *   {
 *     prompt: string,
 *     decomposition?: StoredDecomposition,
 *     qmdDocuments?: PdeQmdDocument[],
 *     qmd?: { collection?: string, collections?: string[], limit?: number, mode?: "hybrid" | "lex" | "vector", rerank?: boolean },
 *     resolvedAmbiguities?: Record<string, string>,
 *     additionalContext?: string[]
 *   }
 */

import { NextRequest, NextResponse } from "next/server"
import { trace } from "@/lib/tracer"
import { preparePdeExecutionPrompt } from "@/lib/pde/execution-prompt"
import { retrievePdeQmdDocuments, type PdeQmdRetrievalConfig } from "@/lib/pde/qmd-memory"
import type { PdeQmdDocument, StoredDecomposition } from "@/lib/pde-types"

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  const expectedToken = process.env.THREEWAY_EH_TOKEN || process.env.EH_TOKEN
  if (!expectedToken) {
    console.warn(`Auth token not configured for PDE execution prompt endpoint in ${process.env.NODE_ENV}`)
    return process.env.NODE_ENV !== "production"
  }
  return token === expectedToken
}

function resolveQmdConfig(bodyQmd: unknown): PdeQmdRetrievalConfig | undefined {
  const qmd = bodyQmd && typeof bodyQmd === "object" ? (bodyQmd as Partial<PdeQmdRetrievalConfig>) : undefined
  const allowBodyPaths = process.env.NODE_ENV !== "production" && process.env.QMD_ALLOW_BODY_PATHS === "true"
  const dbPath = process.env.QMD_DB_PATH || (allowBodyPaths ? qmd?.dbPath : undefined)

  if (!dbPath) return undefined

  return {
    dbPath,
    configPath: process.env.QMD_CONFIG_PATH || (allowBodyPaths ? qmd?.configPath : undefined),
    collection: qmd?.collection,
    collections: qmd?.collections,
    limit: qmd?.limit,
    mode: qmd?.mode,
    rerank: qmd?.rerank,
  }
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

    const suppliedQmdDocuments = Array.isArray(body.qmdDocuments)
      ? (body.qmdDocuments as PdeQmdDocument[]).filter((document) => typeof document?.excerpt === "string")
      : []

    const retrievalConfig = resolveQmdConfig(body.qmd)

    const seedPacket = preparePdeExecutionPrompt({
      prompt,
      decomposition: body.decomposition as StoredDecomposition | undefined,
      qmdDocuments: suppliedQmdDocuments,
      resolvedAmbiguities:
        body.resolvedAmbiguities && typeof body.resolvedAmbiguities === "object"
          ? body.resolvedAmbiguities
          : undefined,
      additionalContext: Array.isArray(body.additionalContext) ? body.additionalContext : undefined,
    })

    const retrievedQmdDocuments = retrievalConfig
      ? await retrievePdeQmdDocuments(
          [
            ...seedPacket.context.explicit.lexicalTerms,
            ...seedPacket.context.implicit.hypotheticalDocumentQueries,
          ],
          retrievalConfig,
        )
      : []

    const packet = preparePdeExecutionPrompt({
      prompt,
      decomposition: body.decomposition as StoredDecomposition | undefined,
      qmdDocuments: [...suppliedQmdDocuments, ...retrievedQmdDocuments],
      resolvedAmbiguities:
        body.resolvedAmbiguities && typeof body.resolvedAmbiguities === "object"
          ? body.resolvedAmbiguities
          : undefined,
      additionalContext: Array.isArray(body.additionalContext) ? body.additionalContext : undefined,
    })

    trace("pde.execution_prompt.prepared", {
      hasDecomposition: !!body.decomposition,
      suppliedQmdDocumentCount: suppliedQmdDocuments.length,
      retrievedQmdDocumentCount: retrievedQmdDocuments.length,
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
