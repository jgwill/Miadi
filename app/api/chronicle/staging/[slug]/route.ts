// GET /api/chronicle/staging/<slug>[?file=<path>]
//
// One exploration: its title, intent, files and answers, and one file's text when asked.
// A file is served only if the reader lists it (lib/staging-read.mjs), so `.git`, links, binaries
// and anything outside the folder answer 404. Ref: jgwill/Miadi#966.
import { atTheDoor, noStore } from "@/app/explorer/lib/access"
import { stagingRoot } from "@/app/explorer/lib/staging"
import { explorationDir, listFiles, readAnswers, readListedFile, summaryOf } from "@/lib/staging-read.mjs"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ slug: string }> }

export async function GET(request: Request, { params }: Context) {
  const door = await atTheDoor(request)
  if (door.response) return door.response
  const { slug } = await params
  const root = stagingRoot()
  const dir = explorationDir(root, slug)
  const summary = dir ? summaryOf(root, slug) : null
  if (!dir || !summary) return noStore({ error: "not_found", message: "No such exploration." }, 404)
  const file = new URL(request.url).searchParams.get("file")
  if (file !== null) {
    const text = readListedFile(dir, file)
    if (text === null) return noStore({ error: "not_found", message: "That file is not served." }, 404)
    return noStore({ file, text })
  }
  return noStore({ ...summary, files: listFiles(dir).map((f: { path: string; bytes: number }) => ({ path: f.path, bytes: f.bytes })), answers: readAnswers(dir) })
}
