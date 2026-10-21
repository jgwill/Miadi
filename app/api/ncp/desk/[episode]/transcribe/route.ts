// POST /api/ncp/desk/<episode>/transcribe[?author=<key>]   multipart: audio=<recording>
//
// The author's spoken instruction, as text they can read and correct before
// sending it. Groq's whisper-large-v3 in the language spoken, the same model
// the capture service uses (packages/capture-service/src/transcription.ts).
// The recording is not kept. Ref: jgwill/Miadi#780.
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { liveDisabled } from "@/app/ncp/lib/agent-turn"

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
    // A transcription is paid for: the same gate as the revision it serves (review F4).
    if (liveDisabled()) throw new DeskError(503, "Model calls are turned off here (NCP_AGENT_DISABLED). Type the instruction instead.")
    if (!caller.agentLive && !caller.sharedWriter) throw new DeskError(403, "A transcription is paid for: it needs a person holding \u201CAsk the story agents\u201D, or the writer token.")
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) throw new DeskError(400, "The recording is longer than this door takes (20 MB).")
    const key = process.env.GROQ_API_KEY
    if (!key) throw new DeskError(503, "No transcription key is configured (GROQ_API_KEY). Type the instruction instead.")
    const form = await request.formData().catch(() => null)
    const audio = form?.get("audio")
    if (!(audio instanceof Blob) || audio.size === 0) throw new DeskError(400, "Send the recording as multipart field `audio`.")
    if (audio.size > MAX_BYTES) throw new DeskError(400, "The recording is longer than this door takes (20 MB).")
    const out = new FormData()
    out.append("file", audio, audio.type.includes("mp4") ? "take.mp4" : audio.type.includes("ogg") ? "take.ogg" : "take.webm")
    out.append("model", "whisper-large-v3")
    out.append("response_format", "verbose_json")
    const response = await fetch(GROQ_TRANSCRIPTIONS_URL, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: out })
    const result = (await response.json().catch(() => null)) as { text?: string; language?: string; error?: { message?: string } } | null
    if (!response.ok || typeof result?.text !== "string") {
      throw new DeskError(502, `The transcription failed: ${result?.error?.message ?? response.status}. Type the instruction instead.`)
    }
    // verbose_json names the language heard, so the author sees it before sending.
    return noStore({ text: result.text.trim(), ...(result.language ? { language: result.language } : {}) })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
