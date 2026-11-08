/**
 * Speech to text for the app's record buttons: Groq's whisper-large-v3 in
 * the language spoken, the model the capture service uses
 * (packages/capture-service/src/transcription.ts). The recording is not kept.
 * The Author's Desk door (app/api/ncp/desk/[episode]/transcribe) and the
 * general door (app/api/voice/transcribe) both call this. jgwill/Miadi#884
 */

const GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
export const MAX_TRANSCRIBE_BYTES = 20 * 1024 * 1024

export class TranscribeError extends Error {
  constructor(public status: 400 | 502 | 503, message: string) {
    super(message)
    this.name = "TranscribeError"
  }
}

/** The recording from a multipart request's `audio` field, checked for size. */
export async function audioFrom(request: Request): Promise<Blob> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_TRANSCRIBE_BYTES + 64 * 1024) throw new TranscribeError(400, "The recording is longer than this door takes (20 MB).")
  const form = await request.formData().catch(() => null)
  const audio = form?.get("audio")
  if (!(audio instanceof Blob) || audio.size === 0) throw new TranscribeError(400, "Send the recording as multipart field `audio`.")
  if (audio.size > MAX_TRANSCRIBE_BYTES) throw new TranscribeError(400, "The recording is longer than this door takes (20 MB).")
  return audio
}

/** The words said in `audio`, and the language heard when the model names it. */
export async function transcribe(audio: Blob): Promise<{ text: string; language?: string }> {
  const key = process.env.GROQ_API_KEY
  if (!key) throw new TranscribeError(503, "No transcription key is configured (GROQ_API_KEY). Type it instead.")
  const out = new FormData()
  out.append("file", audio, audio.type.includes("mp4") ? "take.mp4" : audio.type.includes("ogg") ? "take.ogg" : "take.webm")
  out.append("model", "whisper-large-v3")
  out.append("response_format", "verbose_json")
  const response = await fetch(GROQ_TRANSCRIPTIONS_URL, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: out })
  const result = (await response.json().catch(() => null)) as { text?: string; language?: string; error?: { message?: string } } | null
  if (!response.ok || typeof result?.text !== "string") {
    throw new TranscribeError(502, `The transcription failed: ${result?.error?.message ?? response.status}. Type it instead.`)
  }
  // verbose_json names the language heard, so the person sees it before sending.
  return { text: result.text.trim(), ...(result.language ? { language: result.language } : {}) }
}
