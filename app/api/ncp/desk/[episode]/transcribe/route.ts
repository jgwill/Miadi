// POST /api/ncp/desk/<episode>/transcribe[?author=<key>]   multipart: audio=<recording>
//
// The author's spoken instruction, as text they can read and correct before
// sending it. Groq's whisper-large-v3 in the language spoken, through
// lib/transcribe.ts, which the general door app/api/voice/transcribe shares.
// The recording is not kept. Ref: jgwill/Miadi#780, jgwill/Miadi#884.
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { liveDisabled } from "@/app/ncp/lib/agent-turn"
import { audioFrom, transcribe, TranscribeError } from "@/lib/transcribe"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author records here.")
    resolveDeskEpisode(ref)
    // A transcription is paid for: the same gate as the revision it serves (review F4).
    if (liveDisabled()) throw new DeskError(503, "Model calls are turned off here (NCP_AGENT_DISABLED). Type the instruction instead.")
    if (!caller.agentLive && !caller.sharedWriter) throw new DeskError(403, "A transcription is paid for: it needs a person holding \u201CAsk the story agents\u201D, or the writer token.")
    const audio = await audioFrom(request).catch((err) => { throw err instanceof TranscribeError ? new DeskError(err.status, err.message) : err })
    const heard = await transcribe(audio).catch((err) => { throw err instanceof TranscribeError ? new DeskError(err.status, err.message.replace("Type it instead.", "Type the instruction instead.")) : err })
    return noStore(heard)
  } catch (error) {
    return deskErrorResponse(error)
  }
}
