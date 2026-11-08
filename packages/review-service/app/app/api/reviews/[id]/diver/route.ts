import { checkToken } from "@/lib/auth-token"
import { DiverError, serializeDiverState, setDiverReady } from "@/lib/diver"

export const runtime = "nodejs"

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = checkToken(request)
  if (authError) return Response.json({ error: authError }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }
  if (!body || typeof body !== "object" || typeof (body as { ready?: unknown }).ready !== "boolean") {
    return Response.json({ error: "ready must be a boolean." }, { status: 400 })
  }
  const input = body as { ready: boolean; version?: unknown; by?: unknown }
  if (input.version !== undefined && (!Number.isInteger(input.version) || Number(input.version) <= 0)) {
    return Response.json({ error: "version must be a positive integer." }, { status: 400 })
  }
  if (input.by !== undefined && typeof input.by !== "string") {
    return Response.json({ error: "by must be a plain name." }, { status: 400 })
  }

  try {
    const { id } = await params
    const state = await setDiverReady(id, {
      ready: input.ready,
      version: input.version as number | undefined,
      by: input.by as string | undefined,
      kind: "agent",
    })
    return Response.json(serializeDiverState(state))
  } catch (error) {
    if (error instanceof DiverError) {
      return Response.json({ error: error.message }, { status: error.status })
    }
    return Response.json({ error: "Could not update Deep Diver state." }, { status: 500 })
  }
}
