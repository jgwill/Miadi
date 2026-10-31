import { checkToken } from "@/lib/auth-token"
import { ensureWorkflowSchema, setKindSuggestion, setReviewKind, setReviewWorkflow, serializeWorkflowFields, WorkflowError } from "@/lib/workflow"

export async function workflowApi(request: Request, id: string, operation: "kind" | "kind-suggestion" | "workflow") {
  const authError = checkToken(request)
  if (authError) return Response.json({ error: authError }, { status: 401 })
  let body: Record<string, unknown>
  try {
    const parsed = await request.json()
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error()
    body = parsed
  } catch { return Response.json({ error: "Invalid JSON body." }, { status: 400 }) }
  try {
    await ensureWorkflowSchema()
    let review
    if (operation === "kind") review = await setReviewKind(id, body.kind)
    else if (operation === "kind-suggestion") review = await setKindSuggestion(id, body.kind, body.confidence, body.by)
    else {
      if (typeof body.start !== "boolean" || (body.version !== undefined && (!Number.isInteger(body.version) || Number(body.version) <= 0)) || (body.by !== undefined && typeof body.by !== "string")) throw new WorkflowError("Invalid workflow input.")
      review = await setReviewWorkflow(id, { start: body.start, version: body.version as number | undefined, by: body.by as string ?? "agent", kind: "agent" })
    }
    return Response.json({ id, ...serializeWorkflowFields(review) }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return Response.json({ error: error instanceof WorkflowError ? error.message : "Could not update review." }, { status: error instanceof WorkflowError ? error.status : 500 })
  }
}
