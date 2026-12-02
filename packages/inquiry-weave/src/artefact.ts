/**
 * Inquiry artefact identity and the empty vessel.
 *
 * The mystery boundary lives here: scaffoldVessel() creates a named, empty
 * directory and nothing else. The inquiry's substance is written by humans
 * (and their chosen ceremonies), never by this package.
 */

import { appendFile, mkdir, readFile, rename } from "node:fs/promises"
import { existsSync, statSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"

export interface ArtefactIdentity {
  name: string
  dir: string
}

export class ArtefactResolutionError extends Error {}

export interface PrefixArtefactResult {
  artefact: ArtefactIdentity
  renamedFrom?: string
}

/** Give a prepared artefact its episode identity before issue/weave writes. */
export async function ensureEpisodePrefix(
  artefact: ArtefactIdentity,
  episodeNumber: number,
  options: { dryRun?: boolean } = {},
): Promise<PrefixArtefactResult> {
  if (/^ep\d+-/.test(artefact.name)) return { artefact }
  const targetName = `ep${episodeNumber}-${artefact.name}`
  const targetDir = join(dirname(artefact.dir), targetName)
  if (existsSync(targetDir)) {
    throw new ArtefactResolutionError(
      `cannot prefix artefact: destination already exists: ${targetDir}`,
    )
  }
  if (!options.dryRun) await rename(artefact.dir, targetDir)
  return {
    artefact: { name: targetName, dir: targetDir },
    renamedFrom: artefact.dir,
  }
}

export function resolveArtefact(inquiryRoot: string, ref: string): ArtefactIdentity {
  const trimmed = ref.trim().replace(/\/+$/, "") || "."
  // `.` and `./x` / `../x` name the working directory, never the shelf: joined to the
  // inquiry root first, `.` resolved to the root itself, and a sync of `.` once
  // copied 31 865 files (1.5 GB) of the shelf into an episode (2026-09-04).
  const cwdRelative = trimmed === "." || trimmed === ".." || /^\.\.?\//.test(trimmed)
  const candidates = cwdRelative
    ? [resolve(/*turbopackIgnore: true*/ trimmed)]
    : [join(/*turbopackIgnore: true*/ inquiryRoot, trimmed), isAbsolute(trimmed) ? trimmed : resolve(/*turbopackIgnore: true*/ trimmed)]
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      return { name: basename(candidate), dir: candidate }
    }
  }
  throw new ArtefactResolutionError(
    `artefact not found: ${ref} (looked under ${inquiryRoot} and as a path)`,
  )
}

export interface ArtefactNameParts {
  episodeNumber: number
  slug: string
  date?: Date
  uuid?: string
}

/** Newest convention observed in the wild: ep<NNN>-<slug>-<YYMMDD>-<uuid>. */
export function buildArtefactName(parts: ArtefactNameParts): string {
  const date = parts.date ?? new Date()
  const yymmdd = date.toISOString().slice(2, 10).replace(/-/g, "")
  return `ep${parts.episodeNumber}-${parts.slug}-${yymmdd}-${parts.uuid ?? randomUUID()}`
}

export interface ScaffoldVesselOptions {
  dryRun?: boolean
}

export async function scaffoldVessel(
  inquiryRoot: string,
  name: string,
  options: ScaffoldVesselOptions = {},
): Promise<ArtefactIdentity> {
  const dir = join(inquiryRoot, name)
  if (options.dryRun) {
    return { name, dir }
  }
  if (existsSync(dir)) {
    throw new ArtefactResolutionError(`artefact directory already exists: ${dir}`)
  }
  await mkdir(dir, { recursive: true })
  return { name, dir }
}

export interface BackLinkInput {
  episodeAbsPath: string
  issue?: string
  /** Issues that follow from `issue`, each written as its own line. */
  related?: Array<{ issue: string; kind?: string }>
}

/**
 * Append the ep090-style back-link into the artefact's AGENTS.md — only when
 * the episode path is not already mentioned. Never overwrites existing text.
 */
export async function appendBackLink(
  artefactDir: string,
  input: BackLinkInput,
): Promise<boolean> {
  const filePath = join(artefactDir, "AGENTS.md")
  let existing = ""
  if (existsSync(filePath)) existing = await readFile(filePath, "utf8")
  if (existing.includes(input.episodeAbsPath)) return false
  const lines = [`\`${input.episodeAbsPath}\``]
  if (input.issue) lines.push(`related issue ${input.issue}`)
  for (const related of input.related ?? []) {
    lines.push(`related issue ${related.issue}${related.kind ? ` (${related.kind})` : ""}`)
  }
  const separator = existing === "" || existing.endsWith("\n") ? "" : "\n"
  await appendFile(filePath, `${separator}${existing === "" ? "" : "\n"}${lines.join("\n")}\n`)
  return true
}
