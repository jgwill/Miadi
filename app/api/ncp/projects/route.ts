import { NextResponse } from "next/server"
import { validateApiToken } from "@/lib/api-access"
import { newProject, toProjectId } from "@miadi/ncp-story-studio/store"
import { readNcp, validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { isProjectId, resolveStore, seedFixtures } from "@/app/ncp/lib/store"

export const dynamic = "force-dynamic"

/** GET /api/ncp/projects — list the story projects this surface holds. */
export async function GET(request: Request) {
  if (!(await validateApiToken(request))) {
    return NextResponse.json({ error: "reader token required" }, { status: 401 })
  }
  const resolved = await resolveStore()
  const projects = await resolved.store.list()
  return NextResponse.json({
    store: { kind: resolved.store.kind, location: resolved.store.location, writable: resolved.writable },
    projects,
  })
}

/**
 * POST /api/ncp/projects — create a project from a document in any recognized
 * dialect, or seed the bundled examples with `{"seed": true}`.
 */
export async function POST(request: Request) {
  if (!(await validateApiToken(request, true))) {
    return NextResponse.json({ error: "writer token required" }, { status: 401 })
  }
  const resolved = await resolveStore()
  if (!resolved.writable) {
    return NextResponse.json(
      { error: `this store is read-only; set ${resolved.configuredBy}` },
      { status: 409 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "body must be JSON" }, { status: 400 })
  }
  const input = (body ?? {}) as { seed?: boolean; document?: unknown; projectId?: string; title?: string }

  if (input.seed) {
    return NextResponse.json(await seedFixtures())
  }

  if (input.document === undefined) {
    return NextResponse.json({ error: "`document` is required (or `seed: true`)" }, { status: 400 })
  }
  if (input.title !== undefined && typeof input.title !== "string") {
    return NextResponse.json({ error: "`title` must be a string" }, { status: 400 })
  }
  if (input.projectId !== undefined && !isProjectId(input.projectId)) {
    return NextResponse.json(
      {
        error:
          "`projectId` must be a project id: letters, digits and ._~@+- only, 1-128 characters, " +
          "starting with a letter or digit",
      },
      { status: 400 },
    )
  }

  let read: ReturnType<typeof readNcp>
  try {
    read = readNcp(input.document, input.title ? { storyOverrides: { title: input.title } } : undefined)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    )
  }

  const projectId = input.projectId ?? toProjectId(read.document.story.title ?? read.document.story.id ?? "story")
  if (await resolved.store.get(projectId)) {
    return NextResponse.json({ error: `project \`${projectId}\` already exists` }, { status: 409 })
  }

  const saved = await resolved.store.save(
    newProject(read.document, {
      projectId,
      meta: {
        source: "api",
        tags: [`dialect:${read.dialect}`],
        read_notes: read.notes.map((note) => `${note.path}: ${note.action}`),
      },
    }),
  )

  return NextResponse.json(
    {
      project_id: saved.project_id,
      updated_at: saved.updated_at,
      dialect: read.dialect,
      notes: read.notes,
      validation: summarize(validateNcpDocument(saved.document)),
    },
    { status: 201 },
  )
}

function summarize(validation: ReturnType<typeof validateNcpDocument>) {
  return {
    valid: validation.valid,
    errors: validation.errors.length,
    warnings: validation.warnings.length,
    counts: validation.counts,
    extensions_used: validation.extensions_used,
  }
}
