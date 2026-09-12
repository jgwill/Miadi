import { NextResponse } from "next/server"
import { validateToken } from "@/lib/api-tokens"
import { toNcpDocument, validateNcpDocument, type Story } from "@miadi/ncp-story-studio/schema"
import { resolveStore } from "@/app/ncp/lib/store"

export const dynamic = "force-dynamic"

interface RouteContext {
  params: Promise<{ projectId: string }>
}

/** GET one project, with its validation report. */
export async function GET(request: Request, { params }: RouteContext) {
  if (!validateToken(request)) {
    return NextResponse.json({ error: "reader token required" }, { status: 401 })
  }
  const { projectId } = await params
  const resolved = await resolveStore()
  const project = await resolved.store.get(projectId)
  if (!project) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })

  const validation = validateNcpDocument(project.document)
  return NextResponse.json({
    project,
    validation: {
      valid: validation.valid,
      issues: validation.issues,
      counts: validation.counts,
      extensions_used: validation.extensions_used,
    },
  })
}

/**
 * PUT a story. `expected_updated_at` makes the write conditional, so a stale
 * client cannot silently overwrite a newer edit.
 */
export async function PUT(request: Request, { params }: RouteContext) {
  if (!validateToken(request, true)) {
    return NextResponse.json({ error: "writer token required" }, { status: 401 })
  }
  const { projectId } = await params
  const resolved = await resolveStore()
  if (!resolved.writable) {
    return NextResponse.json({ error: `this store is read-only; set ${resolved.configuredBy}` }, { status: 409 })
  }

  const existing = await resolved.store.get(projectId)
  if (!existing) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "body must be JSON" }, { status: 400 })
  }
  const input = (body ?? {}) as { story?: Story; expected_updated_at?: string }
  if (!input.story) return NextResponse.json({ error: "`story` is required" }, { status: 400 })

  const document = toNcpDocument(input.story)
  const validation = validateNcpDocument(document)
  if (!validation.valid) {
    return NextResponse.json(
      { error: "the story has structural errors", issues: validation.errors },
      { status: 422 },
    )
  }

  try {
    const saved = await resolved.store.save(
      { ...existing, document },
      input.expected_updated_at ? { expected_updated_at: input.expected_updated_at } : undefined,
    )
    return NextResponse.json({ project_id: saved.project_id, updated_at: saved.updated_at })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const conflict = error instanceof Error && error.name === "StoryStoreConflictError"
    return NextResponse.json({ error: message }, { status: conflict ? 409 : 500 })
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!validateToken(request, true)) {
    return NextResponse.json({ error: "writer token required" }, { status: 401 })
  }
  const { projectId } = await params
  const resolved = await resolveStore()
  if (!resolved.writable) {
    return NextResponse.json({ error: `this store is read-only; set ${resolved.configuredBy}` }, { status: 409 })
  }
  const removed = await resolved.store.remove(projectId)
  if (!removed) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })
  return NextResponse.json({ removed: projectId })
}
