import { createHash } from "node:crypto"

export type TranscriptProvenance = {
  method?: "youtube_captions" | "local_transcription" | "supplied"
  language?: string
  track?: string
  covers?: string
  fetched_at?: string
  by?: string
  sha256?: string
}

const keys = ["method", "language", "track", "covers", "fetched_at", "by", "sha256"] as const
const methods = new Set(["youtube_captions", "local_transcription", "supplied"])

export function parseTranscriptProvenance(value: unknown): TranscriptProvenance | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const input = value as Record<string, unknown>
  const result: Record<string, string> = {}
  for (const key of keys) {
    if (typeof input[key] !== "string") continue
    const text = input[key].trim()
    if (!text || text.length > 200 || (key === "method" && !methods.has(text))) continue
    result[key] = text
  }
  return Object.keys(result).length ? result as TranscriptProvenance : null
}

export function transcriptDigest(text: string) {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

export const DIGEST_MISMATCH = "provenance.sha256 does not match the transcript"

export function transcriptMetadata(review: {
  transcript?: string | null
  transcript_sha256?: string | null
  transcript_provenance?: TranscriptProvenance | null
}) {
  return {
    transcript_sha256: review.transcript ? review.transcript_sha256 ?? transcriptDigest(review.transcript) : null,
    transcript_chars: review.transcript?.length ?? 0,
    transcript_provenance: review.transcript_provenance ?? null,
  }
}

export function transcriptProvenanceLine(provenance?: TranscriptProvenance | null) {
  if (!provenance) return null
  return `Transcript: ${[provenance.method, provenance.language, provenance.track, provenance.covers].filter(Boolean).join(" · ")}`
}
