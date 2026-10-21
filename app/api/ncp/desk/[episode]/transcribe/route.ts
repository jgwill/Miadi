// POST /api/ncp/desk/<episode>/transcribe[?author=<key>]   multipart: audio=<recording>
//
// The author's spoken instruction, as text they can read and correct before
// sending it. Groq's whisper-large-v3 in the language spoken, the same model
// the capture service uses (packages/capture-service/src/transcription.ts).
// The recording is not kept. Ref: jgwill/Miadi#780.
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

const GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
const MAX_BYTES = 20 * 1024 * 1024

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author records here.")
    resolveDeskEpisode(ref)
    const key = process.env.GROQ_API_KEY
    if (!key) throw new DeskError(503, "No transcription key is configured (GROQ_API_KEY). Type the instruction instead.")
    const form = await request.formData().catch(() => null)
    const audio = form?.get("audio")
    if (!(audio instanceof Blob) || audio.size === 0) throw new DeskError(400, "Send the recording as multipart field `audio`.")
    if (audio.size > MAX_BYTES) throw new DeskError(400, "The recording is longer than this door takes (20 MB).")
    const out = new FormData()
    out.append("file", audio, audio.type.includes("mp4") ? "take.mp4" : audio.type.includes("ogg") ? "take.ogg" : "take.webm")
    out.append("model", "whisper-large-v3")
    out.append("response_format", "json")
    const response = await fetch(GROQ_TRANSCRIPTIONS_URL, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: out })
    const result = (await response.json().catch(() => null)) as { text?: string; error?: { message?: string } } | null
    if (!response.ok || typeof result?.text !== "string") {
      throw new DeskError(502, `The transcription failed: ${result?.error?.message ?? response.status}. Type the instruction instead.`)
    }
    return noStore({ text: result.text.trim() })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
