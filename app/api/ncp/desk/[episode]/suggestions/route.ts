// POST /api/ncp/desk/<episode>/suggestions?author=<key>
//      { surface: "question" | "spark", text, by?, sources: [{ address, ... }], rationale?, uncertainty?, move?: { cardId, to } }
//
// An agent proposes a question or a spark to an author's desk. The suggestion
// arrives as its own record, undecided; only the author decides on it, and its
// text never becomes the author's. A person proposes under their own name, always;
// only the shared writer token names the agent in `by`. Ref: jgwill/Miadi#780.
import crypto from "node:crypto"
import { createDesk, proposeSuggestion, type Citation, type SurfaceKind } from "@miadi/authors-desk"
import { deskCaller, deskErrorResponse, noStore, personForDeskKey } from "@/app/ncp/desk/lib/caller"
import { DeskError, landDesk, readDesk, resolveDeskEpisode, saveDesk, updateDesk } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const author = new URL(request.url).searchParams.get("author")
    if (!author) throw new DeskError(400, "Name the desk the suggestion is for with ?author=<key>.")
    const caller = await deskCaller(request, author)
    if (!caller.suggest) throw new DeskError(403, "Suggestions take a writer, or a person who may ask the studio's agents.")
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) throw new DeskError(400, "Send the suggestion as JSON.")
    const by = caller.person
      ? caller.person.name
      : caller.sharedWriter && typeof body.by === "string" && body.by.trim()
        ? body.by.trim()
        : null
    if (!by) throw new DeskError(400, "Name the agent proposing it in `by`.")
    // Every suggestion becomes a pushed commit that is never rewound (P9): its size is bounded (review F3).
    for (const field of ["text", "rationale", "uncertainty"] as const) {
      if (typeof body[field] === "string" && (body[field] as string).length > 4000) throw new DeskError(400, `\`${field}\` is longer than 4000 characters.`)
    }
    if (by.length > 200) throw new DeskError(400, "`by` is longer than 200 characters.")
    if (Array.isArray(body.sources) && body.sources.length > 20) throw new DeskError(400, "A suggestion cites at most 20 sources.")
    const id = `sugg-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex")}`
    const suggestion = {
      id,
      surface: body.surface as "question" | "spark",
      text: typeof body.text === "string" ? body.text : "",
      by,
      at: new Date().toISOString(),
      sources: Array.isArray(body.sources) ? (body.sources as Citation[]) : [],
      ...(typeof body.rationale === "string" ? { rationale: body.rationale } : {}),
      ...(typeof body.uncertainty === "string" ? { uncertainty: body.uncertainty } : {}),
      // A proposed move of one of the author's cards to another surface (Episode 560, B1).
      ...(body.move && typeof body.move === "object" && !Array.isArray(body.move)
        ? { move: { cardId: String((body.move as Record<string, unknown>).cardId ?? ""), to: String((body.move as Record<string, unknown>).to ?? "") as SurfaceKind } }
        : {}),
    }
    // A person who has not opened their desk in this episode yet still receives
    // it: the desk is made to hold the suggestion, with their name and no word of theirs.
    let stored
    if (readDesk(episode, author).desk === null) {
      const person = await personForDeskKey(author)
      if (!person) throw new DeskError(404, `There is no desk for ${author} in ${episode.name}, and no person holds that key.`)
      stored = saveDesk(episode, author, proposeSuggestion(createDesk({ author: person.name, episode: episode.address }), suggestion), null)
    } else {
      stored = updateDesk(episode, author, (desk) => proposeSuggestion(desk, suggestion))
    }
    const landing = await landDesk(episode, author, { author: stored.desk?.author ?? author, act: `${by} suggested a ${suggestion.surface}` })
    return noStore({ id, revision: stored.revision, landing }, 201)
  } catch (error) {
    return deskErrorResponse(error)
  }
}
