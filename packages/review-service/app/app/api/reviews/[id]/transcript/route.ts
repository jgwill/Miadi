import { checkToken } from "@/lib/auth-token"
import { getReview } from "@/lib/reviews-store"
import { attachTranscript, toTranscriptRecord } from "@/lib/transcript"

export const runtime = "nodejs"
// Gemini transcription of a long video can take minutes; allow the plan's max.
export const maxDuration = 300

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// GET /api/reviews/:id/transcript -> stored transcript (404 when none yet)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = checkToken(req)
  if (authError) return Response.json({ error: authError }, { status: 401 })

  const { id } = await params
  if (!UUID_PATTERN.test(id)) {
    return Response.json({ error: "Invalid review id." }, { status: 400 })
  }

  const review = await getReview(id)
  if (!review) return Response.json({ error: "Review not found." }, { status: 404 })

  const record = toTranscriptRecord(review)
  if (!record) {
    return Response.json(
      { id, has_transcript: false, error: "No transcript yet. POST to this URL to create one." },
      { status: 404 },
    )
  }
  return Response.json({
    id,
    has_transcript: true,
    transcript: record.transcript,
    transcript_source: record.source,
    transcript_updated_at: record.updatedAt,
    transcript_chars: record.transcript_chars,
    transcript_sha256: record.transcript_sha256,
    transcript_provenance: record.transcript_provenance,
  })
}

// POST /api/reviews/:id/transcript
//   {}                                  -> Gemini transcribes the review's video
//   { "transcript": "..." }             -> store the supplied transcript as-is
//   { ..., "overwrite": true }          -> replace an existing transcript
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = checkToken(req)
  if (authError) return Response.json({ error: authError }, { status: 401 })

  const { id } = await params
  if (!UUID_PATTERN.test(id)) {
    return Response.json({ error: "Invalid review id." }, { status: 400 })
  }

  let body: { transcript?: unknown; overwrite?: unknown; provenance?: unknown } = {}
  const raw = await req.text()
  if (raw.trim()) {
    try {
      body = JSON.parse(raw)
    } catch {
      return Response.json({ error: "Body must be JSON." }, { status: 400 })
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Body must be a JSON object." }, { status: 400 })
  }
  if (body.transcript !== undefined && typeof body.transcript !== "string") {
    return Response.json({ error: "transcript must be a string." }, { status: 400 })
  }

  const result = await attachTranscript(id, {
    transcript: body.transcript as string | undefined,
    overwrite: body.overwrite === true,
    provenance: body.provenance,
  })

  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        ...(result.record
          ? {
              has_transcript: true,
              transcript_source: result.record.source,
              transcript_updated_at: result.record.updatedAt,
              transcript_chars: result.record.transcript_chars,
              transcript_sha256: result.record.transcript_sha256,
              transcript_provenance: result.record.transcript_provenance,
            }
          : {}),
      },
      { status: result.status },
    )
  }

  return Response.json(
    {
      id,
      has_transcript: true,
      created: result.created,
      transcript: result.record.transcript,
      transcript_source: result.record.source,
      transcript_updated_at: result.record.updatedAt,
      transcript_chars: result.record.transcript_chars,
      transcript_sha256: result.record.transcript_sha256,
      transcript_provenance: result.record.transcript_provenance,
    },
    { status: result.created ? 201 : 200 },
  )
}
