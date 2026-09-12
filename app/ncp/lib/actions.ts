"use server"

// Server actions for the studio's edits and its agent turns.
//
// A server action is a POST endpoint like any other, so each one checks the
// same credential the REST routes check (`./auth`). Without it the studio is a
// reader: the pages render, nothing writes, and no model is called.
import { revalidatePath } from "next/cache"
import Anthropic from "@anthropic-ai/sdk"
import {
  createEmptyStory,
  newProject,
  toProjectId,
  type StoryProject,
} from "@miadi/ncp-story-studio/store"
import {
  readNcp,
  toNcpDocument,
  validateNcpDocument,
  type Story,
  type ValidationIssue,
} from "@miadi/ncp-story-studio/schema"
import {
  DEFAULT_PERSONA_ORDER,
  PERSONAS,
  runAgentTurn,
  buildLatticeContext,
  buildSystemInstruction,
  type AgentModel,
  type AgentTurn,
  type LinkCheck,
  type MessageSegment,
  type PersonaId,
} from "@miadi/ncp-story-studio/agents"
import { NOT_AUTHORIZED, canRead, canWrite } from "./auth"
import { resolveStore } from "./store"

export interface ActionResult<T = undefined> {
  ok: boolean
  error?: string
  /** Something the user should know that did not stop the action. */
  note?: string
  data?: T
}

function failure(error: string): ActionResult<never> {
  return { ok: false, error }
}

/** A project id must name one project, not a path and not a rewrite of itself. */
const PROJECT_ID = /^[A-Za-z0-9][A-Za-z0-9._~@+-]{0,127}$/

function badProjectId(projectId: string): string | undefined {
  if (typeof projectId !== "string" || !PROJECT_ID.test(projectId)) {
    return `\`${projectId}\` is not a project id: letters, digits and ._~@+- only, 1-128 characters.`
  }
  return undefined
}

function issueKey(issue: ValidationIssue): string {
  return `${issue.code}@${issue.path}`
}

/**
 * Replace a project's story. `expectedUpdatedAt` guards against a lost edit.
 *
 * A story that was already invalid when it arrived — the Shawshank export
 * numbers some signposts twice — stays editable: the save is refused only for
 * errors this edit *introduces*, and the pre-existing ones are reported back.
 */
export async function saveStory(input: {
  projectId: string
  story: Story
  expectedUpdatedAt?: string
  /** Save despite a version conflict, overwriting whatever is stored. */
  force?: boolean
}): Promise<ActionResult<{ updatedAt: string }>> {
  if (!(await canWrite())) return failure(NOT_AUTHORIZED)
  const invalidId = badProjectId(input.projectId)
  if (invalidId) return failure(invalidId)

  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)

  const existing = await resolved.store.get(input.projectId)
  if (!existing) return failure(`No project \`${input.projectId}\`.`)

  const before = validateNcpDocument(existing.document)
  const after = validateNcpDocument(toNcpDocument(input.story))
  const known = new Set(before.errors.map(issueKey))
  const introduced = after.errors.filter((issue) => !known.has(issueKey(issue)))
  if (introduced.length > 0) {
    const first = introduced[0]
    return failure(
      `This edit introduces ${introduced.length} structural error(s), starting at ${first?.path}: ${first?.message}`,
    )
  }

  try {
    const saved = await resolved.store.save(
      { ...existing, document: toNcpDocument(input.story) },
      input.expectedUpdatedAt && !input.force ? { expected_updated_at: input.expectedUpdatedAt } : undefined,
    )
    revalidatePath(`/ncp/studio/${input.projectId}`)
    revalidatePath("/ncp")
    return {
      ok: true,
      data: { updatedAt: saved.updated_at },
      note:
        after.errors.length > 0
          ? `Saved with ${after.errors.length} pre-existing structural error(s) — see the validation view.`
          : undefined,
    }
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error))
  }
}

/** Start an empty project. */
export async function createProject(input: {
  title: string
  genre?: string
  logline?: string
}): Promise<ActionResult<{ projectId: string }>> {
  if (!(await canWrite())) return failure(NOT_AUTHORIZED)
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)
  const title = typeof input.title === "string" ? input.title.trim() : ""
  if (title.length === 0) return failure("A project needs a title.")

  const projectId = toProjectId(title)
  if (await resolved.store.get(projectId)) return failure(`A project \`${projectId}\` already exists.`)

  const story = createEmptyStory({ id: projectId, title, genre: input.genre, logline: input.logline })
  await resolved.store.save(newProject(toNcpDocument(story), { projectId, meta: { source: "created in the studio" } }))
  revalidatePath("/ncp")
  return { ok: true, data: { projectId } }
}

/** Import a document in any recognized dialect. */
export async function importDocument(input: {
  raw: string
  title?: string
}): Promise<ActionResult<{ projectId: string; dialect: string; notes: number; valid: boolean }>> {
  if (!(await canWrite())) return failure(NOT_AUTHORIZED)
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)

  let parsed: unknown
  try {
    parsed = JSON.parse(input.raw)
  } catch (error) {
    return failure(`That is not JSON: ${error instanceof Error ? error.message : String(error)}`)
  }

  const title = typeof input.title === "string" && input.title.trim().length > 0 ? input.title.trim() : undefined

  let read: ReturnType<typeof readNcp>
  try {
    read = readNcp(parsed, title ? { storyOverrides: { title } } : undefined)
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error))
  }

  const projectId = toProjectId(title ?? read.document.story.title ?? read.document.story.id ?? "story")
  if (await resolved.store.get(projectId)) return failure(`A project \`${projectId}\` already exists.`)

  const project: StoryProject = newProject(read.document, {
    projectId,
    meta: {
      source: "imported",
      tags: [`dialect:${read.dialect}`],
      read_notes: read.notes.map((note) => `${note.path}: ${note.action}`),
    },
  })
  await resolved.store.save(project)
  revalidatePath("/ncp")
  return {
    ok: true,
    data: {
      projectId,
      dialect: read.dialect,
      notes: read.notes.length,
      valid: validateNcpDocument(read.document).valid,
    },
  }
}

// ---------------------------------------------------------------------------
// The agent turn
// ---------------------------------------------------------------------------

const MODEL_ID = process.env.NCP_AGENT_MODEL ?? "claude-opus-5"

function apiKey(): string | undefined {
  return process.env.NCP_ANTHROPIC_KEY ?? process.env.ANTHROPIC_API_KEY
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

export interface AgentAnswer {
  text: string
  segments?: MessageSegment[]
  unresolved: string[]
  provenance: { model_id: string; context_mode: string; context_characters: number }
  live: boolean
  reason?: string
}

/**
 * One agent turn about a story. A live model call needs three things at once:
 * the write credential, `NCP_AGENT_ENABLED=1`, and a key. Anything short of
 * that returns the prompt that would have been sent and spends nothing.
 */
export async function askAgent(input: {
  projectId: string
  message: string
  history?: AgentTurn[]
  personas?: PersonaId[]
  live?: boolean
}): Promise<ActionResult<AgentAnswer>> {
  if (!(await canRead())) return failure(NOT_AUTHORIZED)
  const invalidId = badProjectId(input.projectId)
  if (invalidId) return failure(invalidId)
  if (typeof input.message !== "string" || input.message.trim().length === 0) {
    return failure("Ask something first.")
  }

  const resolved = await resolveStore()
  const project = await resolved.store.get(input.projectId)
  if (!project) return failure(`No project \`${input.projectId}\`.`)

  const personas = (Array.isArray(input.personas) ? input.personas : DEFAULT_PERSONA_ORDER).filter(
    (persona): persona is PersonaId => typeof persona === "string" && persona in PERSONAS,
  )
  const roster = personas.length > 0 ? personas : DEFAULT_PERSONA_ORDER

  const blocked =
    process.env.NCP_AGENT_ENABLED !== "1"
      ? "live calls are off (set NCP_AGENT_ENABLED=1 to allow them)"
      : !apiKey()
        ? "no key is configured (NCP_ANTHROPIC_KEY or ANTHROPIC_API_KEY)"
        : !(await canWrite())
          ? "a writer credential is required for a live call"
          : undefined

  if (!input.live || blocked) {
    const context = buildLatticeContext(project.document.story)
    const system = buildSystemInstruction(roster)
    const explanation = input.live && blocked ? ` A live call was asked for but ${blocked}.` : ""
    return {
      ok: true,
      data: {
        text:
          `Dry run: nothing was sent to a model.${explanation}\n\n` +
          `Model that would answer: ${MODEL_ID}\n` +
          `Story carried as: ${context.mode} (${context.characters} characters)\n\n` +
          `--- system instruction ---\n${system}`,
        unresolved: [],
        provenance: {
          model_id: `${MODEL_ID} (not called)`,
          context_mode: context.mode,
          context_characters: context.characters,
        },
        live: false,
        reason: blocked ?? "dry run requested",
      },
    }
  }

  try {
    const response = await runAgentTurn(new AnthropicAgentModel(), {
      story: project.document.story,
      message: input.message,
      history: input.history,
      personas: roster,
    })
    return {
      ok: true,
      data: {
        text: response.text,
        segments: response.segments,
        unresolved: response.links
          .filter((link: LinkCheck) => !link.resolved)
          .map((link: LinkCheck) => `${link.link.kind}:${link.link.id}`),
        provenance: response.provenance,
        live: true,
      },
    }
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error))
  }
}
