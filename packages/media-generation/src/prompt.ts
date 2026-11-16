/**
 * A prompt version: one fixed text of a clip prompt, kept whole and exactly as
 * sent. A version is frozen when it is made and never edited; a change is a new
 * version that names the one it revises.
 */

import { sha256Hex } from "./vocabulary.js"

export interface PromptVersionInput {
  /** The prompt this is a version of: one shot of one script segment. */
  prompt_id: string
  /** 1 for the first version. */
  version: number
  /** The version this one revises, or null for the first. */
  revision_of?: number | null
  /** The script segment the prompt shoots, when there is one. */
  segment_id?: string
  /** The shot letter within the segment (`A` by default in a workspace). */
  shot?: string
  /** What is seen: the action and the framing. */
  does?: string
  /** Why it happens: the intent behind the shot. */
  why?: string
  /** The words sent to be spoken, which may differ from the segment's script. */
  says_as_prompted?: string
  /** The exact text sent to the generator, whole. */
  text: string
  /** The person or agent who wrote this version. */
  written_by: string
  /** When it was written, ISO 8601. */
  written_at: string
  /** Why it was revised, for a version that revises another. */
  reason?: string
}

export type PromptVersion = Readonly<PromptVersionInput & { revision_of: number | null; text_sha256: string }>

/** The part of a prompt version a job keeps: enough to find it and to prove it did not change. */
export interface PromptVersionRef {
  prompt_id: string
  version: number
  text_sha256: string
}

function required(value: unknown, name: string): string {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`a prompt version needs ${name}`)
  return value
}

/** Make a prompt version: checks its fields, computes `text_sha256`, and freezes it. */
export function promptVersion(input: PromptVersionInput): PromptVersion {
  required(input.prompt_id, "prompt_id")
  required(input.written_by, "written_by")
  required(input.written_at, "written_at")
  if (typeof input.text !== "string" || input.text.length === 0) throw new TypeError("a prompt version needs its text")
  if (!Number.isInteger(input.version) || input.version < 1) throw new TypeError("a prompt version's number is an integer from 1")
  const revision_of = input.revision_of ?? null
  if (revision_of !== null && (!Number.isInteger(revision_of) || revision_of >= input.version)) {
    throw new TypeError("a prompt version revises an earlier version")
  }
  return Object.freeze({ ...input, revision_of, text_sha256: sha256Hex(input.text) })
}

/** The next version of a prompt. Fields not given are carried from the previous version, except `reason`. */
export function revisePrompt(
  previous: PromptVersion,
  change: Partial<Omit<PromptVersionInput, "prompt_id" | "version" | "revision_of">> & Pick<PromptVersionInput, "text" | "written_by" | "written_at">,
): PromptVersion {
  const { text_sha256: _sha, reason: _reason, ...carried } = previous
  return promptVersion({ ...carried, ...change, prompt_id: previous.prompt_id, version: previous.version + 1, revision_of: previous.version })
}

/** Whether a version's text still matches the digest it was made with: false means it was edited after the fact. */
export function promptIntact(version: Pick<PromptVersion, "text" | "text_sha256">): boolean {
  return sha256Hex(version.text) === version.text_sha256
}

export function promptRef(version: PromptVersion): PromptVersionRef {
  return { prompt_id: version.prompt_id, version: version.version, text_sha256: version.text_sha256 }
}
