import { NextResponse } from "next/server"
import { requireStudio } from "@/app/ncp/lib/reach"
import {
  detectDialect,
  readNcp,
  validateNcpDocument,
  type ValidateOptions,
} from "@miadi/ncp-story-studio/schema"

export const dynamic = "force-dynamic"

/**
 * POST a document to have it read and validated without storing anything.
 * This is the contract a producer of NCP data checks itself against.
 */
export async function POST(request: Request) {
  const denied = await requireStudio(request, "reader")
  if (denied) return denied

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "body must be JSON" }, { status: 400 })
  }
  const input = (body ?? {}) as { document?: unknown; options?: ValidateOptions; read?: boolean }
  if (input.document === undefined) {
    return NextResponse.json({ error: "`document` is required" }, { status: 400 })
  }

  const dialect = detectDialect(input.document)
  if (input.read === false) {
    const validation = validateNcpDocument(input.document, input.options)
    return NextResponse.json({ dialect, read: false, validation })
  }

  try {
    const read = readNcp(input.document)
    return NextResponse.json({
      dialect: read.dialect,
      read: true,
      notes: read.notes,
      validation: validateNcpDocument(read.document, input.options),
    })
  } catch (error) {
    return NextResponse.json(
      { dialect, error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    )
  }
}
