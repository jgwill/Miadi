// POST /api/ncp/desk/<episode>/proposals[?author=<key>]
//      { action: "accept" | "withdraw", source: "<proposals file address>", group: "<id>" }
//
// Accepting a proposed group keeps the acceptance at the desk (a suggestion
// record from the file and the author's decision) and makes a version of the
// group's Creative-domain prompt. Withdrawing appends the author's taking back
// and labels that version "withdrawn"; the version stays in the provider's
// history and is never deleted. Only the desk's author does either.
//
// The version is made only when the tracing provider offers its write door
// (jgwill/Miadi#780, proposed on branch feature/tracing-prompt-write-780 and
// waiting for the llmops owner's yes, jgwill/Miadi#769). Until then an
// acceptance names the prompt it will make and is kept as waiting for it.
import { createDesk, decideSuggestion, proposeSuggestion, standingDecision, type AuthorsDesk } from "@miadi/authors-desk"
import { createTracingService, type TracingService } from "@miadi/tracing"
import { LangfuseProvider } from "@miadi/tracing-langfuse"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, deskFile, landDesk, readDesk, resolveDeskEpisode, saveDesk, updateDesk } from "@/app/ncp/desk/lib/desk-store"
import { draftOfGroup, proposalsFor, suggestionOfGroup } from "@/app/ncp/desk/lib/proposals"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

interface PromptWriter {
  writable(domain: "creative"): boolean
  createPrompt(domain: "creative", draft: ReturnType<typeof draftOfGroup> & { config: Record<string, unknown> }): Promise<{ name: string; version: number }>
  labelPrompt(domain: "creative", name: string, version: number, labels: string[]): Promise<unknown>
}

/** The provider's write door, when the service offers it and the Creative domain has keys. */
function promptWriter(service: TracingService): PromptWriter | null {
  const candidate = service as unknown as Partial<PromptWriter>
  if (typeof candidate.writable !== "function" || typeof candidate.createPrompt !== "function" || typeof candidate.labelPrompt !== "function") return null
  return candidate.writable("creative") ? (candidate as PromptWriter) : null
}

const WAITING =
  "Accepted and kept at the desk. The Creative version waits for the tracing provider's write door (jgwill/Miadi#769); the desk names the prompt it will make."

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author accepts or takes back a proposal.")
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as { action?: unknown; source?: unknown; group?: unknown } | null
    const action = body?.action
    if (action !== "accept" && action !== "withdraw") throw new DeskError(400, 'Send { action: "accept" | "withdraw", source, group }.')
    const file = proposalsFor(episode).find((f) => f.address === body?.source)
    if (!file) throw new DeskError(404, `No proposals file ${String(body?.source)} names this desk's episode.`)
    const group = file.groups.find((g) => g.id === body?.group)
    if (!group) throw new DeskError(404, `${file.address} has no group ${String(body?.group)}.`)

    const writer = promptWriter(createTracingService(new LangfuseProvider()))
    const now = new Date().toISOString()
    const deskAddress = `${episode.address}/${deskFile(caller.key)}`

    if (action === "accept") {
      const current = readDesk(episode, caller.key).desk
      const record = current?.suggestions.find((s) => s.id === group.suggestionId)
      const standing = record ? standingDecision(record) : undefined
      // Accepted and still waiting for its version: accepting again makes the version, once the door exists.
      if (standing?.kind === "accepted" && standing.prompt) throw new DeskError(409, `This group is accepted, and ${standing.prompt} is its version.`)
      if (standing?.kind === "accepted" && !writer) throw new DeskError(409, WAITING)
      const author = current?.author ?? caller.person?.name
      if (!author) throw new DeskError(404, "There is no desk here yet.")

      // The version first: a write that fails leaves the desk as it was.
      let prompt: string | undefined
      if (writer) {
        // A revision the author accepted is what the version holds (proposals/revise).
        const revised = current?.suggestions.filter((s) => s.id.startsWith(`${group.suggestionId}-revision-`) && standingDecision(s)?.kind === "accepted").at(-1)
        const draft = draftOfGroup(file, group, { address: deskAddress, acceptedBy: author })
        const made = await writer.createPrompt("creative", revised ? { ...draft, text: revised.text, config: { ...draft.config, revised_from: revised.id } } : draft)
        prompt = `miadi-tracing:creative/prompt/${made.name}@${made.version}`
      }
      const accept = (desk: AuthorsDesk) => {
        const withRecord = desk.suggestions.some((s) => s.id === group.suggestionId) ? desk : proposeSuggestion(desk, suggestionOfGroup(file, group))
        return decideSuggestion(withRecord, group.suggestionId, { kind: "accepted", at: now, promptName: group.promptName, ...(prompt ? { prompt } : {}) })
      }
      let stored
      try {
        stored = current ? updateDesk(episode, caller.key, accept) : saveDesk(episode, caller.key, accept(createDesk({ author, episode: episode.address })), null)
      } catch (error) {
        if (prompt) throw new DeskError(409, `The version ${prompt} was made, but the desk could not keep the acceptance: ${(error as Error).message}`)
        throw error
      }
      const landing = await landDesk(episode, caller.key, { author, act: `${author} accepted the proposal "${group.name}"` })
      return noStore({ ...stored, landing, prompt: prompt ?? null, message: prompt ? `Accepted. ${prompt} is made.` : WAITING })
    }

    // withdraw
    const current = readDesk(episode, caller.key).desk
    const suggestion = current?.suggestions.find((s) => s.id === group.suggestionId)
    const standing = suggestion ? standingDecision(suggestion) : undefined
    if (!current || standing?.kind !== "accepted") throw new DeskError(409, "Only an accepted group is taken back.")
    if (standing.prompt && writer) {
      const at = standing.prompt.lastIndexOf("@")
      await writer.labelPrompt("creative", group.promptName, Number(standing.prompt.slice(at + 1)), ["withdrawn"])
    }
    const stored = updateDesk(episode, caller.key, (desk) => decideSuggestion(desk, group.suggestionId, { kind: "withdrawn", at: now }))
    const landing = await landDesk(episode, caller.key, { author: current.author, act: `${current.author} took back the proposal "${group.name}"` })
    return noStore({
      ...stored,
      landing,
      prompt: standing.prompt ?? null,
      message: standing.prompt
        ? `Taken back. ${standing.prompt} stays in the provider's history${writer ? ', labelled "withdrawn"' : ""}.`
        : "Taken back. No version had been made.",
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
