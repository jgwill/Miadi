import { sql, type ReviewRow } from "@/lib/db"
import { getWorkflowReview, validateActor, WorkflowError } from "@/lib/workflow"
import { transcriptLabels, type SpeakerNames } from "@/lib/transcript-parser"

export async function setTranscriptSpeakers(id: string, input: unknown, actor: unknown) {
  const by = validateActor(actor)
  const review = await getWorkflowReview(id)
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new WorkflowError("speakers must be an object.")
  const labels = transcriptLabels(review.transcript ?? "")
  const additions: SpeakerNames = Object.create(null)
  const removals: string[] = []
  for (const [label, value] of Object.entries(input)) {
    if (!labels.includes(label)) throw new WorkflowError("Speaker label is not in the transcript.")
    if (typeof value !== "string" || /[\r\n<>]/.test(value) || value.trim().length > 60) throw new WorkflowError("Names must be up to 60 characters, without line breaks or angle brackets.")
    if (value.trim()) additions[label] = { name: value.trim(), by, at: new Date().toISOString() }
    else removals.push(label)
  }
  const rows = await sql`UPDATE reviews SET transcript_speakers = (COALESCE(transcript_speakers, '{}'::jsonb) - ${removals}::text[]) || ${JSON.stringify(additions)}::jsonb WHERE id = ${id} AND transcript IS NOT DISTINCT FROM ${review.transcript ?? null} RETURNING *` as ReviewRow[]
  if (!rows.length) throw new WorkflowError("Transcript changed. Reload before naming speakers.", 409)
  return rows[0]
}
