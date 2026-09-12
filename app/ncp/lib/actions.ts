"use server"

// Server actions for the studio's edits. They run on the server, so the browser
// never holds a write credential; the REST routes under /api/ncp cover
// programmatic access and are token-gated there.
import { revalidatePath } from "next/cache"
import {
  createEmptyStory,
  newProject,
  toProjectId,
  type StoryProject,
} from "@miadi/ncp-story-studio/store"
import { readNcp, toNcpDocument, validateNcpDocument, type Story } from "@miadi/ncp-story-studio/schema"
import { resolveStore } from "./store"

export interface ActionResult<T = undefined> {
  ok: boolean
  error?: string
  data?: T
}

function failure(error: string): ActionResult<never> {
  return { ok: false, error }
}

/** Replace a project's story. `expectedUpdatedAt` guards against a lost edit. */
export async function saveStory(input: {
  projectId: string
  story: Story
  expectedUpdatedAt?: string
}): Promise<ActionResult<{ updatedAt: string }>> {
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)

  const existing = await resolved.store.get(input.projectId)
  if (!existing) return failure(`No project \`${input.projectId}\`.`)

  const validation = validateNcpDocument(toNcpDocument(input.story))
  if (!validation.valid) {
    const first = validation.errors[0]
    return failure(`${validation.errors.length} structural error(s), starting at ${first?.path}: ${first?.message}`)
  }

  try {
    const saved = await resolved.store.save(
      { ...existing, document: toNcpDocument(input.story) },
      input.expectedUpdatedAt ? { expected_updated_at: input.expectedUpdatedAt } : undefined,
    )
    revalidatePath(`/ncp/studio/${input.projectId}`)
    revalidatePath("/ncp")
    return { ok: true, data: { updatedAt: saved.updated_at } }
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
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)
  const title = input.title.trim()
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
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)

  let parsed: unknown
  try {
    parsed = JSON.parse(input.raw)
  } catch (error) {
    return failure(`That is not JSON: ${error instanceof Error ? error.message : String(error)}`)
  }

  let read: ReturnType<typeof readNcp>
  try {
    read = readNcp(parsed, input.title ? { storyOverrides: { title: input.title } } : undefined)
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error))
  }

  const projectId = toProjectId(input.title ?? read.document.story.title ?? read.document.story.id)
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

export async function deleteProject(projectId: string): Promise<ActionResult> {
  const resolved = await resolveStore()
  if (!resolved.writable) return failure(`This store is read-only. Set ${resolved.configuredBy} to author.`)
  const removed = await resolved.store.remove(projectId)
  revalidatePath("/ncp")
  return removed ? { ok: true } : failure(`No project \`${projectId}\`.`)
}
