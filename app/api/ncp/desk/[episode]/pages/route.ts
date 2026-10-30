// POST /api/ncp/desk/<episode>/pages[?author=<key>]   multipart: page=<image>
//      a handwritten page photographed at the desk: kept under the episode's
//      captures/<id>/ (uncommitted, like a voice take) and transcribed, so the
//      author corrects the transcription and saves it as a card's words.
// GET  /api/ncp/desk/<episode>/pages?id=<id>[&author=<key>]
//      the photo itself, for the desk.
//
// Episode 560, B5: "there was a part of it that happens on paper". The
// photographed page is the card's source (`miadi-chronicle:<N>/captures/<id>/page.<ext>`);
// the committed record is the author's corrected text. Ref: jgwill/Miadi#780.
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import Anthropic from "@anthropic-ai/sdk"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { apiKey } from "@/app/ncp/lib/agent-turn"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ episode: string }> }

const MODEL = process.env.MIADI_DESK_PAGE_MODEL ?? "claude-sonnet-5-5"
const MAX_BYTES = 12 * 1024 * 1024
/** What the model reads; a phone's HEIC is refused with a way forward. */
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }
const ID = /^\d{12}$/

/** A capture id like a phone take's: yyMMddHHmmss on the host's clock, unused in this episode. */
function captureId(capturesDir: string): string {
  const at = new Date()
  for (let i = 0; i < 60; i++) {
    const d = new Date(at.getTime() + i * 1000)
    const pad = (n: number) => String(n).padStart(2, "0")
    const id = `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    if (!fs.existsSync(path.join(capturesDir, id))) return id
  }
  throw new DeskError(409, "No free capture id in the next minute; try again.")
}

async function transcribe(bytes: Buffer, mediaType: string): Promise<string> {
  const client = new Anthropic({ apiKey: apiKey() })
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system:
      "You transcribe one photographed handwritten page for its author. Write exactly what is written, in its language, with its line breaks. Do not correct, translate, summarise or complete anything. Mark a word you cannot read as [?]. Note a drawing or diagram in one bracketed line, such as [a sketch of a circle with four arrows]. Answer with the transcription only.",
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data: bytes.toString("base64") } },
          { type: "text", text: "Transcribe this page." },
        ],
      },
    ],
  })
  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim()
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author brings a page in.")
    const episode = resolveDeskEpisode(ref)
    const form = await request.formData().catch(() => null)
    const file = form?.get("page")
    if (!file || typeof file === "string") throw new DeskError(400, "Send the photo as the form field `page`.")
    if (/heic|heif/i.test(file.type)) throw new DeskError(422, "This photo is HEIC. Take it with the desk's camera button, or set the phone's camera to “Most Compatible” (JPEG).")
    const ext = TYPES[file.type]
    if (!ext) throw new DeskError(422, `A page is a JPEG, PNG, WebP or GIF photo, not ${file.type || "an unknown type"}.`)
    if (file.size > MAX_BYTES) throw new DeskError(422, "The photo is larger than 12 MB.")
    const bytes = Buffer.from(await file.arrayBuffer())

    const capturesDir = path.join(resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir, "captures")
    fs.mkdirSync(capturesDir, { recursive: true, mode: 0o2775 })
    const id = captureId(capturesDir)
    const dir = path.join(capturesDir, id)
    fs.mkdirSync(dir, { mode: 0o2775 })
    const filename = `page.${ext}`
    fs.writeFileSync(path.join(dir, filename), bytes, { mode: 0o664 })
    const address = `${episode.address}/captures/${id}/${filename}`

    // Transcribing calls a model: the same reach the desk's reviser asks for.
    let transcription: string | null = null
    let reason: string | null = null
    if (!apiKey()) reason = "No model key is configured on this host; the photo is kept, and you can write from it."
    else if (!caller.agentLive && !caller.sharedWriter) reason = "Transcribing calls a model: it needs “Ask the story agents”. The photo is kept, and you can write from it."
    else {
      try {
        transcription = await transcribe(bytes, file.type)
      } catch (error) {
        reason = `The transcription failed (${(error as Error).message}); the photo is kept.`
      }
    }
    const at = new Date().toISOString()
    if (transcription) fs.writeFileSync(path.join(dir, `transcription_${id}_PAGE.txt`), `${transcription}\n`, { mode: 0o664 })
    fs.writeFileSync(
      path.join(dir, "capture.json"),
      `${JSON.stringify(
        {
          schema: "miadi.episode-page.v1",
          episode: { path: episode.name },
          by: caller.person?.name ?? caller.key,
          at,
          image: { filename, relativePath: `captures/${id}/${filename}`, bytes: bytes.length, sha256: crypto.createHash("sha256").update(bytes).digest("hex"), mimetype: file.type },
          transcription: transcription ? { file: `transcription_${id}_PAGE.txt`, model: MODEL, at } : null,
        },
        null,
        2,
      )}\n`,
      { mode: 0o664 },
    )
    return noStore({ id, address, transcription, reason }, 201)
  } catch (error) {
    return deskErrorResponse(error)
  }
}

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const id = new URL(request.url).searchParams.get("id") ?? ""
    if (!ID.test(id)) throw new DeskError(400, "Name the page with ?id=<12 digits>.")
    const dir = path.join(resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir, "captures", id)
    const name = Object.values(TYPES)
      .map((ext) => `page.${ext}`)
      .find((n) => fs.existsSync(path.join(dir, n)))
    if (!name || fs.lstatSync(path.join(dir, name)).isSymbolicLink()) throw new DeskError(404, `No page ${id} in ${episode.address}.`)
    const type = Object.entries(TYPES).find(([, ext]) => name.endsWith(`.${ext}`))![0]
    return new Response(new Uint8Array(fs.readFileSync(path.join(dir, name))), {
      headers: { "content-type": type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
