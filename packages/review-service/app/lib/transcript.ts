import { generateText } from "ai"
import { sql, type ReviewRow } from "./db"
import { googleProvider, REVIEW_MODEL } from "./review"
import { getReview } from "./reviews-store"
import { DIGEST_MISMATCH, parseTranscriptProvenance, transcriptDigest, transcriptMetadata, type TranscriptProvenance } from "./transcript-metadata"

export { parseTranscript } from "./transcript-parser"

export type TranscriptRecord = {
  transcript: string
  source: string
  updatedAt: string
  transcript_sha256: string | null
  transcript_chars: number
  transcript_provenance: TranscriptProvenance | null
}

const TRANSCRIPT_PROMPT = `Transcribe the spoken audio of the attached video verbatim, end to end.
Rules:
- Plain text only. No commentary, no summary, no headings.
- Start a new paragraph at each speaker change or natural pause, prefixed with its timestamp as [mm:ss] (or [h:mm:ss] past one hour).
- If several speakers are distinguishable, prefix with a short label after the timestamp, e.g. "[03:12] Speaker 2:".
- Keep the original language. Do not translate.
- If there is no speech, output exactly: (no speech)`

// Transcription is copying, not reasoning: low thinking ("minimal" is rejected by this model) and low video
// resolution keep long videos as fast as possible (audio quality is unaffected).
export async function generateTranscript(videoUrl: string): Promise<string> {
  const google = googleProvider()
  const { text } = await generateText({
    model: google(REVIEW_MODEL),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: TRANSCRIPT_PROMPT },
          { type: "file", mediaType: "video/mp4", data: videoUrl },
        ],
      },
    ],
    providerOptions: {
      google: {
        thinkingConfig: { thinkingLevel: "low" },
        mediaResolution: "MEDIA_RESOLUTION_LOW",
      },
    },
  })
  const transcript = text.trim()
  if (!transcript) throw new Error("Gemini returned an empty transcript.")
  return transcript
}

export async function storeTranscript(
  id: string,
  transcript: string,
  source: string,
  provenance?: unknown,
  overwrite = true,
): Promise<TranscriptRecord | null> {
  const text = transcript.trim()
  const metadata = parseTranscriptProvenance(provenance)
  const digest = transcriptDigest(text)
  if (metadata?.sha256 && metadata.sha256 !== digest) throw new Error(DIGEST_MISMATCH)
  const rows = (await sql`
    UPDATE reviews
    SET transcript = ${text},
        transcript_source = ${source},
        transcript_sha256 = ${digest},
        transcript_provenance = ${metadata ? JSON.stringify(metadata) : null}::jsonb,
        transcript_updated_at = now()
    WHERE id = ${id} AND (${overwrite} OR transcript IS NULL OR transcript = '')
    RETURNING transcript, transcript_source, transcript_updated_at, transcript_sha256, transcript_provenance
  `) as ReviewRow[]
  const row = rows[0]
  if (!row?.transcript) return null
  return {
    transcript: row.transcript,
    source: row.transcript_source ?? source,
    updatedAt: String(row.transcript_updated_at),
    ...transcriptMetadata(row),
  }
}

export function toTranscriptRecord(review: ReviewRow): TranscriptRecord | null {
  if (!review.transcript) return null
  return {
    transcript: review.transcript,
    source: review.transcript_source ?? "unknown",
    updatedAt: String(review.transcript_updated_at ?? review.updated_at),
    ...transcriptMetadata(review),
  }
}

export type AttachTranscriptResult =
  | { ok: true; created: boolean; record: TranscriptRecord }
  | { ok: false; status: 400 | 404 | 409 | 422 | 502; error: string; record?: TranscriptRecord }

/**
 * Attaches a transcript to a review. Uses the supplied text when given,
 * otherwise has Gemini transcribe the review's video. An existing transcript is
 * kept unless `overwrite` is true.
 */
export async function attachTranscript(
  id: string,
  options: { transcript?: string; overwrite?: boolean; provenance?: unknown } = {},
): Promise<AttachTranscriptResult> {
  const review = await getReview(id)
  if (!review) return { ok: false, status: 404, error: "Review not found." }

  const existing = toTranscriptRecord(review)
  if (existing && !options.overwrite) {
    return {
      ok: false,
      status: 409,
      error: "Review already has a transcript. Pass overwrite: true to replace it.",
      record: existing,
    }
  }

  const supplied = options.transcript?.trim()
  let transcript: string
  let source: string
  if (supplied) {
    transcript = supplied
    source = "provided"
  } else {
    if (!review.video_url) {
      return { ok: false, status: 400, error: "Review has no video URL to transcribe." }
    }
    try {
      transcript = await generateTranscript(review.video_url)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Transcription failed."
      return { ok: false, status: 502, error: message }
    }
    source = REVIEW_MODEL
  }

  transcript = transcript.trim()
  const provenance = parseTranscriptProvenance(options.provenance)
  if (provenance?.sha256 && provenance.sha256 !== transcriptDigest(transcript)) {
    return { ok: false, status: 422, error: DIGEST_MISMATCH }
  }
  const record = await storeTranscript(id, transcript, source, provenance, options.overwrite === true)
  if (!record) {
    const current = await getReview(id)
    const currentRecord = current && toTranscriptRecord(current)
    if (currentRecord && !options.overwrite) {
      return { ok: false, status: 409, error: "Review already has a transcript. Pass overwrite: true to replace it.", record: currentRecord }
    }
    return { ok: false, status: 404, error: "Review not found." }
  }
  return { ok: true, created: !existing, record }
}
