// POST /api/chronicle/staging/transcribe   multipart: audio=<recording>
//
// A person's spoken answer, as text they can read and correct before sending it. The recording
// is not kept. Through lib/transcribe.ts, which the desk's door shares. Ref: jgwill/Miadi#966.
import { liveDisabled } from "@/app/ncp/lib/agent-turn"
import { atTheDoor, noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { audioFrom, transcribe, TranscribeError } from "@/lib/transcribe"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  const door = await atTheDoor(request)
  if (door.response) return door.response
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  if (liveDisabled()) return noStore({ error: "unavailable", message: "Model calls are turned off here. Type the answer instead." }, 503)
  try {
    return noStore(await transcribe(await audioFrom(request)))
  } catch (error) {
    if (error instanceof TranscribeError) return noStore({ error: "refused", message: error.message }, error.status)
    throw error
  }
}
