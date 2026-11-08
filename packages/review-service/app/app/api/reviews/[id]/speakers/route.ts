import { checkToken } from "@/lib/auth-token"
import { setTranscriptSpeakers } from "@/lib/transcript-speakers"
import { ensureWorkflowSchema, WorkflowError } from "@/lib/workflow"
export const runtime = "nodejs"
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = checkToken(request)
  if (authError) return Response.json({ error: authError }, { status: 401 })
  let body
  try { body = await request.json() } catch { return Response.json({ error: "Invalid JSON body." }, { status: 400 }) }
  try {
    await ensureWorkflowSchema()
    const review = await setTranscriptSpeakers((await params).id, body?.speakers, body?.by)
    return Response.json({ transcript_speakers: review.transcript_speakers })
  } catch (error) {
    return Response.json({ error: error instanceof WorkflowError ? error.message : "Could not save names." }, { status: error instanceof WorkflowError ? error.status : 500 })
  }
}
