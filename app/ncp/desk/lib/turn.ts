// The agents' turn after the author writes (Episode 560, B4: « j'écris et mes
// agents font tout le reste »). When the author has switched it on, saving a
// card's revision queues one turn: an agent reads the card, the frame of the
// work, the story's threads, and the episode's foundations and reviews, and
// posts at most three suggestions with their sources. None writes over the
// author's text; each waits for the author's decision.
//
// The instructions it runs are a ceremony prompt labelled `creative-ready`
// (J4 of the factory's lane plan), so the Pinned panel lists the prompt that
// steers the desk and the author can make a new version of it there. A turn is
// traced at the provider under that prompt version. Ref: jgwill/Miadi#780.
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import Anthropic from "@anthropic-ai/sdk"
import { load, JSON_SCHEMA } from "js-yaml"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { currentFrame, currentRevision, proposeSuggestion, SURFACES, type AuthorsDesk, type Citation, type SurfaceKind } from "@miadi/authors-desk"
import { CREATIVE_READY, isCreativeReady } from "@miadi/llmops"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { readThreads } from "@/app/chronicle/lib/threads"
import { apiKey } from "@/app/ncp/lib/agent-turn"
import { landDesk, readDesk, updateDesk, type DeskEpisode } from "./desk-store"
import { langfuseGet, langfuseKeys, promptTextOf } from "./pinned"

/** The prompt the turn runs, by name; it runs only while the provider labels it creative-ready. */
export const turnPromptName = () => process.env.MIADI_DESK_TURN_PROMPT ?? "miadiRun-2610301930-ep560-261020-fork-02-creative-space-desk-turn"
const MODEL = process.env.MIADI_DESK_TURN_MODEL ?? "claude-sonnet-5-5"
const DOMAIN = "ceremony"
const MAX_SUGGESTIONS = 3

/** What a save tells the author about the turn: queued under a prompt version, or waiting and why. */
export type TurnState = { state: "queued"; prompt: string } | { state: "waiting"; reason: string }
export type TurnReadiness = { ready: true; prompt: TurnPrompt } | { ready: false; reason: string }

export interface TurnPrompt {
  name: string
  version: number
  text: string
  address: string
}

const running = new Set<string>()

/** The card whose revisions grew between two saves of a desk, if any. */
export function revisedCard(before: AuthorsDesk | null, after: AuthorsDesk): string | null {
  for (const card of after.cards) {
    const was = before?.cards.find((c) => c.id === card.id)?.revisions.length ?? 0
    if (card.revisions.length > was) return card.id
  }
  return null
}

async function turnPrompt(): Promise<TurnPrompt | { missing: string }> {
  const name = turnPromptName()
  if (!langfuseKeys(DOMAIN)) return { missing: `No ${DOMAIN} provider keys on this host, so the turn's prompt cannot be read.` }
  const read = await langfuseGet(DOMAIN, `/api/public/v2/prompts/${encodeURIComponent(name)}?label=${encodeURIComponent(CREATIVE_READY)}`)
  if (!read.body || typeof read.body.version !== "number" || !isCreativeReady(read.body)) {
    return { missing: `The turn's prompt ${name} is not labelled ${CREATIVE_READY} yet; the turn runs once it is (J4).` }
  }
  const text = promptTextOf(read.body)
  if (!text) return { missing: `The turn's prompt ${name} v${read.body.version} has no text.` }
  return { name, version: read.body.version, text, address: `miadi-tracing:${DOMAIN}/prompt/${name}@${read.body.version}` }
}

/** Whether a turn can run now, and why not when it cannot. Reads nothing it would write. */
export async function turnReadiness(episode: DeskEpisode, desk: AuthorsDesk, reach: { agentLive: boolean; sharedWriter: boolean }): Promise<TurnReadiness> {
  if (!desk.turn?.on) return { ready: false, reason: "The agents' turn is off. You switch it on at the desk." }
  if (!currentFrame(desk)) return { ready: false, reason: "The agents' turn waits for the frame of the work." }
  if (!(readThreads(episode.name)?.threads ?? []).some((t) => t.domain === "creative")) return { ready: false, reason: "The agents' turn waits for one story thread." }
  if (!apiKey()) return { ready: false, reason: "No model key is configured on this host." }
  if (!reach.agentLive && !reach.sharedWriter) return { ready: false, reason: "The agents' turn calls a model: it needs “Ask the story agents”." }
  const prompt = await turnPrompt()
  if ("missing" in prompt) return { ready: false, reason: prompt.missing }
  return { ready: true, prompt }
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)

function readText(file: string, max: number): string | null {
  try {
    if (fs.lstatSync(file).isSymbolicLink()) return null
    return fs.readFileSync(file, "utf8").slice(0, max)
  } catch {
    return null
  }
}

/** What the episode holds besides the desk: its foundations packets (opening text) and its reviews (addresses and titles). */
function episodeMaterial(episode: DeskEpisode): { address: string; title: string; text?: string }[] {
  const dir = resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir
  const out: { address: string; title: string; text?: string }[] = []
  try {
    for (const name of fs.readdirSync(path.join(dir, "foundations")).sort().slice(0, 4)) {
      const readme = readText(path.join(dir, "foundations", name, "README.md"), 2500)
      const synthesis = readText(path.join(dir, "foundations", name, "synthesis.md"), 2500)
      if (readme || synthesis) out.push({ address: `${episode.address}/foundations/${name}`, title: `foundations/${name}`, text: [readme, synthesis].filter(Boolean).join("\n\n") })
    }
  } catch {}
  try {
    const manifest = load(fs.readFileSync(path.join(dir, "episode.yaml"), "utf8"), { schema: JSON_SCHEMA })
    const reviews = isRec(manifest) && Array.isArray(manifest.reviews) ? manifest.reviews.filter(isRec) : []
    for (const r of reviews.slice(0, 8)) {
      if (typeof r.id === "string") out.push({ address: `miadi-review:${r.id}`, title: typeof r.title === "string" ? r.title : r.id })
    }
  } catch {}
  return out
}

interface Proposed {
  kind: "surface" | "beat" | "question" | "material"
  text: string
  to?: string
  thread?: string
  sources?: string[]
  rationale?: string
  uncertainty?: string
}

function parseProposals(raw: string): Proposed[] {
  const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)
  const value = JSON.parse(json) as { suggestions?: unknown }
  if (!Array.isArray(value.suggestions)) return []
  return value.suggestions.filter(isRec).flatMap((s): Proposed[] => {
    const kind = s.kind
    if (kind !== "surface" && kind !== "beat" && kind !== "question" && kind !== "material") return []
    if (typeof s.text !== "string" || !s.text.trim()) return []
    return [
      {
        kind,
        text: s.text.trim().slice(0, 1200),
        ...(typeof s.to === "string" ? { to: s.to } : {}),
        ...(typeof s.thread === "string" ? { thread: s.thread } : {}),
        ...(Array.isArray(s.sources) ? { sources: s.sources.filter((a): a is string => typeof a === "string") } : {}),
        ...(typeof s.rationale === "string" ? { rationale: s.rationale.slice(0, 600) } : {}),
        ...(typeof s.uncertainty === "string" ? { uncertainty: s.uncertainty.slice(0, 600) } : {}),
      },
    ]
  })
}

/** Record the turn at the provider: a trace and one generation linked to the prompt version that steered it. Best effort. */
async function traceTurn(prompt: TurnPrompt, input: unknown, output: string, startedAt: string): Promise<string | null> {
  const keys = langfuseKeys(DOMAIN)
  if (!keys) return null
  const traceId = crypto.randomBytes(16).toString("hex")
  const endedAt = new Date().toISOString()
  try {
    const res = await fetch(`${keys.base}/api/public/ingestion`, {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Basic ${Buffer.from(`${keys.pub}:${keys.sec}`).toString("base64")}` },
      body: JSON.stringify({
        batch: [
          {
            id: crypto.randomUUID(),
            timestamp: startedAt,
            type: "trace-create",
            body: { id: traceId, timestamp: startedAt, name: prompt.name, input, output, tags: ["desk-turn"], metadata: { prompt: prompt.address } },
          },
          {
            id: crypto.randomUUID(),
            timestamp: endedAt,
            type: "generation-create",
            body: { id: crypto.randomUUID(), traceId, name: "desk-turn", startTime: startedAt, endTime: endedAt, model: MODEL, input, output, promptName: prompt.name, promptVersion: prompt.version },
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    })
    return res.ok ? traceId : null
  } catch {
    return null
  }
}

/** Run one turn for the card just revised. Posts its suggestions and lands the desk; never throws. */
export async function runDeskTurn(episode: DeskEpisode, key: string, cardId: string, prompt: TurnPrompt): Promise<void> {
  const lock = `${episode.name}/${key}`
  if (running.has(lock)) return
  running.add(lock)
  try {
    const { desk } = readDesk(episode, key)
    const card = desk?.cards.find((c) => c.id === cardId)
    const frame = desk ? currentFrame(desk) : undefined
    const rev = card ? currentRevision(card) : undefined
    if (!desk || !card || !rev || !frame) return
    const cardAddress = `${episode.address}/desk/${key}.desk.json#${card.id}`
    const frameAddress = `${episode.address}/desk/${key}.desk.json#frame`
    const threads = (readThreads(episode.name)?.threads ?? []).filter((t) => t.domain === "creative")
    const material = episodeMaterial(episode)
    const input = {
      card: { address: cardAddress, surface: card.surface, title: rev.title ?? null, text: rev.text },
      frame: { address: frameAddress, text: frame.text },
      threads: threads.map((t) => ({ address: `${episode.address}/threads.yaml#${t.code}`, code: t.code, thread: t.name, wanted_result: t.wantedResult, current_reality: t.currentReality, beats: t.beats.map((b) => b.what) })),
      material,
      surfaces: SURFACES.map((s) => s.kind),
    }
    const startedAt = new Date().toISOString()
    const client = new Anthropic({ apiKey: apiKey() })
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system: prompt.text,
      messages: [{ role: "user", content: JSON.stringify(input, null, 2) }],
    })
    const output = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("")
    const traceId = await traceTurn(prompt, input, output, startedAt)
    const given = new Set([cardAddress, frameAddress, ...input.threads.map((t) => t.address), ...material.map((m) => m.address)])
    const by = `the desk's turn (${MODEL})`
    let posted = 0
    for (const p of parseProposals(output).slice(0, MAX_SUGGESTIONS)) {
      const cited: Citation[] = [
        { address: cardAddress, claimStatus: "verified" },
        { address: frameAddress, claimStatus: "verified" },
        // Only addresses the turn was given; anything else it named is left out.
        ...(p.sources ?? []).filter((a) => given.has(a) && a !== cardAddress && a !== frameAddress).map((address): Citation => ({ address, claimStatus: "interpreted" })),
        ...(p.kind === "beat" && p.thread && threads.some((t) => t.code === p.thread) ? [{ address: `${episode.address}/threads.yaml#${p.thread}`, claimStatus: "interpreted" as const }] : []),
        { address: traceId ? `miadi-tracing:${DOMAIN}/trace/${traceId}` : prompt.address, claimStatus: "agent-reported" },
      ]
      const sources = cited.filter((c, i, all) => all.findIndex((x) => x.address === c.address) === i)
      const move = p.kind === "surface" && SURFACES.some((s) => s.kind === p.to) && p.to !== card.surface ? { cardId: card.id, to: p.to as SurfaceKind } : undefined
      if (p.kind === "surface" && !move) continue
      try {
        updateDesk(episode, key, (d) =>
          proposeSuggestion(d, {
            id: `turn-${Date.now().toString(36)}-${posted}`,
            surface: p.kind === "material" ? "spark" : "question",
            text: p.text,
            by,
            at: new Date().toISOString(),
            sources,
            ...(p.rationale ? { rationale: p.rationale } : {}),
            ...(p.uncertainty ? { uncertainty: p.uncertainty } : {}),
            ...(move ? { move } : {}),
          }),
        )
        posted++
      } catch (error) {
        console.warn(`[desk turn] a suggestion was refused: ${(error as Error).message}`)
      }
    }
    if (posted > 0) await landDesk(episode, key, { author: desk.author, act: `the desk's turn suggested ${posted} thing(s) after ${desk.author} saved a card` })
  } catch (error) {
    console.warn(`[desk turn] ${episode.address}/${key}: ${(error as Error).message}`)
  } finally {
    running.delete(lock)
  }
}
