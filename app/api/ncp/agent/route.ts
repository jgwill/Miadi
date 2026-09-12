import { NextResponse } from "next/server"
import Anthropic from "@anthropic-ai/sdk"
import { validateToken } from "@/lib/api-tokens"
import {
  DEFAULT_PERSONA_ORDER,
  PERSONAS,
  buildLatticeContext,
  buildSystemInstruction,
  runAgentTurn,
  type AgentModel,
  type AgentTurn,
  type PersonaId,
} from "@miadi/ncp-story-studio/agents"
import { isProjectId, resolveStore } from "@/app/ncp/lib/store"

export const dynamic = "force-dynamic"

/**
 * A model call costs money, so this route spends nothing unless three things
 * are true at once: `NCP_AGENT_ENABLED=1`, a key is configured, and the caller
 * presents a writer token. Anything else returns the prompt that would have
 * been sent (`dryRun`), which is what the studio panel uses by default.
 */
const MODEL_ID = process.env.NCP_AGENT_MODEL ?? "claude-opus-5"

function apiKey(): string | undefined {
  return process.env.NCP_ANTHROPIC_KEY ?? process.env.ANTHROPIC_API_KEY
}

function liveAllowed(request: Request): { ok: boolean; reason?: string } {
  if (process.env.NCP_AGENT_ENABLED !== "1") {
    return { ok: false, reason: "live calls are off (set NCP_AGENT_ENABLED=1 to allow them)" }
  }
  if (!apiKey()) {
    return { ok: false, reason: "no key configured (NCP_ANTHROPIC_KEY or ANTHROPIC_API_KEY)" }
  }
  if (!validateToken(request, true)) {
    return { ok: false, reason: "a writer token is required for a live call" }
  }
  return { ok: true }
}

class AnthropicAgentModel implements AgentModel {
  readonly id = MODEL_ID
  private readonly client = new Anthropic({ apiKey: apiKey() })

  async generate(input: { system: string; history: { role: "user" | "model"; text: string }[]; prompt: string }) {
    const response = await this.client.messages.create({
      model: MODEL_ID,
      max_tokens: 16000,
      system: input.system,
      messages: [
        ...input.history.map((turn) => ({
          role: turn.role === "model" ? ("assistant" as const) : ("user" as const),
          content: turn.text,
        })),
        { role: "user" as const, content: input.prompt },
      ],
    })
    return response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
  }
}

export async function POST(request: Request) {
  // Even a dry run answers whether a project exists and returns the persona
  // instruction, so it sits behind the reader tier like every other read here.
  if (!validateToken(request)) {
    return NextResponse.json({ error: "reader token required" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "body must be JSON" }, { status: 400 })
  }
  const input = (body ?? {}) as {
    projectId?: string
    message?: string
    history?: AgentTurn[]
    personas?: PersonaId[]
    dryRun?: boolean
  }

  if (typeof input.projectId !== "string" || typeof input.message !== "string" || input.message.trim().length === 0) {
    return NextResponse.json({ error: "`projectId` and `message` are required strings" }, { status: 400 })
  }
  if (!isProjectId(input.projectId)) {
    return NextResponse.json({ error: `no project \`${input.projectId}\`` }, { status: 404 })
  }
  const personas = (Array.isArray(input.personas) ? input.personas : DEFAULT_PERSONA_ORDER).filter(
    (persona): persona is PersonaId => typeof persona === "string" && persona in PERSONAS,
  )
  const roster = personas.length > 0 ? personas : DEFAULT_PERSONA_ORDER

  const resolved = await resolveStore()
  const project = await resolved.store.get(input.projectId)
  if (!project) return NextResponse.json({ error: `no project \`${input.projectId}\`` }, { status: 404 })

  const live = liveAllowed(request)
  const wantsLive = input.dryRun === false

  if (!wantsLive || !live.ok) {
    const context = buildLatticeContext(project.document.story)
    const system = buildSystemInstruction(roster)
    const explanation = wantsLive && !live.ok ? ` A live call was asked for but ${live.reason}.` : ""
    return NextResponse.json({
      text:
        `Dry run: nothing was sent to a model.${explanation}\n\n` +
        `Model that would answer: ${MODEL_ID}\n` +
        `Story carried as: ${context.mode} (${context.characters} characters)\n\n` +
        `--- system instruction ---\n${system}`,
      segments: undefined,
      unresolved: [],
      provenance: {
        model_id: `${MODEL_ID} (not called)`,
        context_mode: context.mode,
        context_characters: context.characters,
      },
      live: false,
      reason: live.ok ? "dryRun requested" : live.reason,
    })
  }

  try {
    const response = await runAgentTurn(new AnthropicAgentModel(), {
      story: project.document.story,
      message: input.message,
      history: input.history,
      personas: roster,
    })
    return NextResponse.json({
      text: response.text,
      segments: response.segments,
      unresolved: response.links.filter((link) => !link.resolved).map((link) => `${link.link.kind}:${link.link.id}`),
      provenance: response.provenance,
      live: true,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 502 },
    )
  }
}
