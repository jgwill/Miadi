import { NextResponse } from "next/server"
import { validateApiToken } from "@/lib/api-access"
import { toNcpDocument, validateNcpDocument, type Story } from "@miadi/ncp-story-studio/schema"
import { isProjectId, resolveStore } from "@/app/ncp/lib/store"
import { requireStudio } from "@/app/ncp/lib/reach"

export const dynamic = "force-dynamic"

interface RouteContext {
  params: Promise<{ projectId: string }>
}

/** GET one project, with its validation report. */
export async function GET(request: Request, { params }: RouteContext) {
  const denied = await requireStudio(request, "reader")
  if (denied) return denied
  const { projectId } = await params
  if (!isProjectId(projectId)) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })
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
  const denied = await requireStudio(request, "writer")
  if (denied) return denied
  const { projectId } = await params
  if (!isProjectId(projectId)) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })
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

  // A story that was already invalid when it arrived stays editable: the write
  // is refused only for errors this edit introduces. The pre-existing ones come
  // back in the response so nobody has to wonder whether they were noticed.
  const document = toNcpDocument(input.story)
  const before = validateNcpDocument(existing.document)
  const after = validateNcpDocument(document)
  const known = new Set(before.errors.map((issue) => `${issue.code}@${issue.path}`))
  const introduced = after.errors.filter((issue) => !known.has(`${issue.code}@${issue.path}`))
  if (introduced.length > 0) {
    return NextResponse.json(
      { error: "this edit introduces structural errors", issues: introduced },
      { status: 422 },
    )
  }

  try {
    const saved = await resolved.store.save(
      { ...existing, document },
      input.expected_updated_at ? { expected_updated_at: input.expected_updated_at } : undefined,
    )
    return NextResponse.json({
      project_id: saved.project_id,
      updated_at: saved.updated_at,
      preexisting_errors: after.errors.length,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const conflict = error instanceof Error && error.name === "StoryStoreConflictError"
    return NextResponse.json({ error: message }, { status: conflict ? 409 : 500 })
  }
}

/** Deleting a project stays with the writer token and admins: `ncp_write` does not reach it. */
export async function DELETE(request: Request, { params }: RouteContext) {
  if (!(await validateApiToken(request, true))) {
    return NextResponse.json({ error: "writer token required" }, { status: 401 })
  }
  const { projectId } = await params
  if (!isProjectId(projectId)) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })
  const resolved = await resolveStore()
  if (!resolved.writable) {
    return NextResponse.json({ error: `this store is read-only; set ${resolved.configuredBy}` }, { status: 409 })
  }
  const removed = await resolved.store.remove(projectId)
  if (!removed) return NextResponse.json({ error: `no project \`${projectId}\`` }, { status: 404 })
  return NextResponse.json({ removed: projectId })
}
