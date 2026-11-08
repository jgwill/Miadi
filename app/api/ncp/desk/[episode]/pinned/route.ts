// GET  /api/ncp/desk/<episode>/pinned[?author=<key>]
//      the follow-up prompts of suspended sessions and the creative-ready ceremony prompts, with
//      their addresses and texts; a viewer who may write the desk also gets each provider page.
// POST /api/ncp/desk/<episode>/pinned[?author=<key>]   { name, domain, text, trace? }
//      a new version of one of them through `miadi-run create`, as the desk's author.
// Ref: jgwill/Miadi#780 (K11).
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { editPinned, pinnedPrompts, PinnedError } from "@/app/ncp/desk/lib/pinned"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    resolveDeskEpisode(ref)
    // No ?author= means the caller's own desk, as the other desk routes read it.
    const author = new URL(request.url).searchParams.get("author")
    const caller = await deskCaller(request, author)
    if (!caller.read) throw new DeskError(403, "Reading the pinned prompts takes a reader of this desk.")
    return noStore(await pinnedPrompts(caller.write))
  } catch (error) {
    return deskErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    resolveDeskEpisode(ref)
    const author = new URL(request.url).searchParams.get("author")
    const caller = await deskCaller(request, author)
    if (!caller.write) throw new DeskError(403, "Only the desk's author makes a new version from here.")
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) throw new DeskError(400, "Send the new version as JSON.")
    const made = await editPinned({
      name: typeof body.name === "string" ? body.name : "",
      domain: typeof body.domain === "string" ? body.domain : "ceremony",
      text: typeof body.text === "string" ? body.text : "",
      trace: typeof body.trace === "string" ? body.trace : null,
      by: caller.person?.name ?? caller.key,
    })
    return noStore(made, 201)
  } catch (error) {
    if (error instanceof PinnedError) return noStore({ error: "refused", message: error.message }, error.status)
    return deskErrorResponse(error)
  }
}
