// POST /api/ncp/desk/<episode>/translate[?author=<key>]   { text, to: "fr" | "en" }
//
// A reading aid at the desk: what arrived (a proposal, a revision, a
// suggestion) in the author's other language. The translation is shown, never
// kept: the original stays the record, and nothing here becomes the author's
// words. One model call per distinct text and language, remembered while the
// server runs. Ref: jgwill/Miadi#780.
import { createHash } from "node:crypto"
import type Anthropic from "@anthropic-ai/sdk"
import { apiKey, liveDisabled } from "@/app/ncp/lib/agent-turn"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { createMessage } from "@/lib/llm-gateway"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

const MODEL = process.env.NCP_DESK_TRANSLATOR_MODEL ?? "claude-haiku-5-5"
const LANGUAGES = { fr: "French (as written in Québec)", en: "English" } as const
const remembered = new Map<string, string>()

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author asks for a translation here.")
    resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as { text?: unknown; to?: unknown } | null
    const text = typeof body?.text === "string" ? body.text.trim() : ""
    const to = body?.to
    if (!text || (to !== "fr" && to !== "en")) throw new DeskError(400, 'Send { text, to: "fr" | "en" }.')
    if (text.length > 12000) throw new DeskError(400, "The text is longer than 12000 characters.")
    const key = createHash("sha256").update(`${to}\n${text}`).digest("hex")
    const known = remembered.get(key)
    if (known) return noStore({ text: known, to, model: MODEL })

    if (liveDisabled()) throw new DeskError(503, "Model calls are turned off here (NCP_AGENT_DISABLED).")
    if (!apiKey()) throw new DeskError(503, "No model key is configured (NCP_ANTHROPIC_KEY or ANTHROPIC_API_KEY).")
    if (!caller.agentLive && !caller.sharedWriter) throw new DeskError(403, "A translation calls a model: it needs a person holding “Ask the story agents”, or the writer token.")

    const { message: response } = await createMessage(
      apiKey(),
      {
        model: MODEL,
        max_tokens: 4000,
        system: [
          `Translate the text the user sends into ${LANGUAGES[to]}.`,
          "Keep its line breaks, lists, names, addresses (miadi-chronicle:…, jgwill/…@…), commit hashes and code as they are.",
          "If it is already in that language, return it unchanged. Return only the translation.",
        ].join(" "),
        messages: [{ role: "user", content: text }],
      },
      { name: "ncp-desk-translate", tags: ["ncp", "desk"], metadata: { episode: ref } },
    )
    const translated = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim()
    if (!translated) throw new DeskError(502, "The translator answered with nothing.")
    if (remembered.size > 500) remembered.delete(remembered.keys().next().value!)
    remembered.set(key, translated)
    return noStore({ text: translated, to, model: MODEL })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
