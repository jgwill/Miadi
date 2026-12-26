/**
 * The episode door — mint, land, relate, author lineage, redeem a receipt —
 * for a caller that never touches the filesystem: the HTTP route and the MCP
 * server both call these and nothing else.
 *
 * The vessel manifest written here is passages' mkepisode shape
 * (packages/passages/js/lib/mkepisode.js buildManifestYaml), lifted into this
 * package so the app, which already depends on @miadi/inquiry-weave, has a
 * typed writer without a process boundary. Byte parity is tested against
 * passages' own function. scaffoldEpisode() keeps writing its thinner
 * `status: scaffold` record for the callers it already has.
 *
 * Ref: jgwill/Miadi#621, jgwill/Miadi#584, jgwill/Miadi#501.
 */

import { recordStory, projectStory } from "./story-holding.js"
import { readEpisodeStories, toEpisodeStoryEntry, episodeStoryRelation } from "@miadi/episodic-memory-schema"
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join, relative } from "node:path"
import { parse } from "yaml"
import { relate, type RelateResult } from "./relate.js"
import { syncArtefact, type SyncResult } from "./sync.js"
import { resolveArtefact } from "./artefact.js"
import { registerEpisode, type RegisterResult } from "./register.js"
import {
  appendLineageEdge,
  LINEAGE_FIELDS,
  lineageFieldOf,
  type AppendLineageEdgeResult,
  type LineageField,
} from "./lineage.js"
import { projectLineageEdge, type LineageEdgeOutcome } from "./lineage-edge.js"
import { resolveMwUrl, resolveEnv, type WeaveEnv } from "./env.js"
import { refuseWithoutMemory } from "./universe.js"
import {
  episodeNumbersOf,
  episodeSequence,
  hasEpisodeManifest,
  localDateStamp,
  missingManifestRemedy,
  resolveEpisode,
  type EpisodeIdentity,
} from "./episode.js"
import { episodeNodeId, registerEpisodeNode, type EpisodeNodeOutcome } from "./episode-node.js"
import { readEpisodeWeave } from "./weave.js"
import { readEpisodeScreenwalks, type EpisodeScreenwalk } from "./captures.js"
import {
  chronicleGitRoot,
  integrateOrigin,
  landPaths,
  originTreeNames,
  preflightChronicle,
  withChronicleLock,
  type IntegrationResult,
  type LandPathsResult,
} from "./git-landing.js"
import {
  existingReviewRelation,
  fetchPublicReview,
  projectEpisodeReview,
  requireReviewRef,
  reviewBaseUrl,
  ReviewError,
  upsertEpisodeReview,
  type PublicReview,
  type ReviewProjection,
} from "./review.js"
import {
  CHAPTER_OR_EPISODE_RULE,
  EPISODE_BRANCHES,
  nearestEpisodes,
  parseEpisodeBranch,
  type EpisodeBranchAnswer,
  type EpisodeBranchRule,
  type NearEpisode,
} from "./chapter-or-episode.js"
import { readEpisodeReviews, reviewNodeId, reviewReference, type EpisodeReviewEntry } from "@miadi/episodic-memory-schema"
import {
  DEFAULT_FOUNDATION_RELATION,
  episodeFoundationPath,
  foundationNodeId,
  readEpisodeFoundations,
  readFoundationsNotHeld,
  withFolderFoundations,
  type EpisodeFoundationEntry,
  type FoundationSource,
  type ObservedEpisodeFoundation,
} from "@miadi/episodic-memory-schema"
import {
  existingFoundationRelation,
  FoundationError,
  foundationLookupFromDir,
  foundationLookupFromFront,
  listEpisodePacketTopics,
  projectEpisodeFoundation,
  readEpisodePacket,
  removeEpisodeFoundationEdge,
  removeEpisodeFoundationEntry,
  requireFoundationSlug,
  upsertEpisodeFoundation,
  type FoundationEdgeRemoval,
  type FoundationLookup,
  type FoundationPacket,
  type FoundationProjection,
} from "./foundation.js"
import {
  NotebookError,
  existingNotebookRelation,
  projectEpisodeNotebook,
  readNotebookFolder,
  requireNotebookRef,
  upsertEpisodeNotebook,
  type NotebookProjection,
} from "./notebook.js"
import { projectNotebookMediaPlans, readNotebookMediaPlans, type MediaPlanProjection } from "./media-plan.js"
import {
  PrototypeError,
  existingPrototypeRelation,
  optionalEditorUrl,
  assertDistinctPrototypeAddresses,
  projectEpisodePrototype,
  prototypeEditorUrl,
  requirePrototypeSlug,
  requirePrototypeUrl,
  upsertEpisodePrototype,
  type PrototypeProjection,
} from "./prototype.js"
import {
  TracingError,
  existingTracingRelation,
  optionalUiUrl,
  projectEpisodeTracing,
  requireTracingRef,
  tracingProviderName,
  tracingUiUrl,
  upsertEpisodeTracing,
  type TracingProjection,
} from "./tracing.js"
import { PdeError, readEpisodePdeFolder, requirePdeUuid, upsertEpisodePde } from "./pde.js"
import { DEFAULT_PDE_RELATION, PDE_ENTRY_KEYS, isRelativePdePath, readEpisodePdes, type EpisodePdeEntry, type ObservedEpisodePde } from "@miadi/episodic-memory-schema"
import { RispecError, existingRispecRelation, projectEpisodeRispec, requireRiseRef, upsertEpisodeRispec, type RispecProjection } from "./rispec.js"
import { DEFAULT_RISPEC_RELATION, readEpisodeRispecs, riseNodeId, riseReference, type EpisodeRispecEntry, type ObservedEpisodeRispec } from "@miadi/episodic-memory-schema"
import {
  CapabilityHoldingError,
  amendEpisodeCapabilityEntry,
  projectEpisodeCapability,
  reconcileEpisodeCapabilityEdge,
  removeEpisodeCapabilityEntries,
  requireCapabilityRef,
  upsertEpisodeCapability,
  type CapabilityEdgeReconcile,
  type CapabilityProjection,
} from "./capability-holding.js"
import {
  DEFAULT_CAPABILITY_RELATION,
  capabilityHoldingKey,
  isCapabilityEvidence,
  isCapabilityRelation,
  isCapabilityVersion,
  readEpisodeCapabilities,
  type CapabilityRelation,
  type EpisodeCapabilityEntry,
} from "@miadi/episodic-memory-schema"
import {
  defaultTracingRelation,
  canonicalTracingRelation,
  readEpisodeTracing,
  tracingKey,
  tracingNodeId,
  type EpisodeTracingEntry,
  type ObservedEpisodeTracing,
} from "@miadi/episodic-memory-schema"
import {
  DEFAULT_PROTOTYPE_RELATION,
  prototypeNodeId,
  readEpisodePrototypes,
  type EpisodePrototypeEntry,
  type ObservedEpisodePrototype,
} from "@miadi/episodic-memory-schema"
import {
  DEFAULT_NOTEBOOK_RELATION,
  notebookNodeId,
  readEpisodeNotebooks,
  type EpisodeNotebookEntry,
  type ObservedEpisodeNotebook,
} from "@miadi/episodic-memory-schema"
import {
  closingIsProven,
  MW_RECEIPT_BASENAME,
  proofWithoutHost,
  proveEpisodeClosing,
  refusePoisonedWheel,
  WHEEL_PROBE_TIMEOUT_MS,
  withoutHost,
  type ClosingReport,
  type StageWithoutHost,
} from "./closing.js"

// ── Errors ──────────────────────────────────────────────────────────────────

export type EpisodeServiceErrorCode =
  | "identity_required"
  | "invalid_number"
  | "invalid_date"
  | "invalid_field"
  | "invalid_branch"
  | "invalid_audience"
  | "chapter_not_episode"
  | "invalid_ref"
  | "invalid_artefact"
  | "invalid_reference"
  | "number_taken"
  | "number_unverifiable"
  | "wheel_refused"
  | "chronicle_not_main"
  | "chronicle_busy"
  | "chronicle_integration_refused"
  | "manifest_missing"
  | "weave_error"
  | "invalid_review"
  | "review_not_found"
  | "review_unreachable"
  | "invalid_media"
  | "media_conflict"
  | "invalid_foundation"
  | "invalid_notebook"
  | "invalid_prototype"
  | "invalid_pde"
  | "invalid_tracing"
  | "invalid_rispec"
  | "foundation_not_found"
  | "foundation_unreachable"

export class EpisodeServiceError extends Error {
  constructor(
    public readonly code: EpisodeServiceErrorCode,
    message: string,
    public readonly detail?: unknown,
  ) {
    super(message)
    this.name = "EpisodeServiceError"
  }
}

// ── Manifest (mkepisode shape) ──────────────────────────────────────────────

export function normalizeSlug(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

const PLAIN_SCALAR = /^[A-Za-z][A-Za-z0-9 ._-]*$/
const YAML_RESERVED = /^(true|false|null|~|yes|no|on|off)$/i

export function yamlScalar(value: unknown): string {
  const text = String(value)
  if (PLAIN_SCALAR.test(text) && !YAML_RESERVED.test(text)) return text
  return JSON.stringify(text)
}

export interface VesselManifestInput {
  number: number
  title: string
  slug: string
  date: string
  goal: string
  references: string[]
  status?: string
  /** Who reads it. A new episode is for the community unless public is asked for (jgwill/Miadi#950). */
  audience?: NewEpisodeAudience
  /** Which branch of the chapter-or-episode rule held, and why. */
  openedAs?: EpisodeBranchAnswer
  /** The caller wrote that edge in other words, so the reason stays here too. */
  keepReason?: boolean
}

/** Who reads an episode, in the words a mint answers with. The site reads the same two values. */
export const EPISODE_AUDIENCE_READERS = {
  community: "people signed in to Miadi",
  public: "everyone, without signing in",
} as const
export type NewEpisodeAudience = keyof typeof EPISODE_AUDIENCE_READERS

/** `community` when nobody says: the site shows an episode without this line to everyone. */
export function parseNewEpisodeAudience(raw: unknown): NewEpisodeAudience {
  if (raw === undefined || raw === null) return "community"
  if (raw === "community" || raw === "public") return raw
  throw new EpisodeServiceError("invalid_audience", `audience must be community or public (got '${String(raw)}')`)
}

/** Byte-identical to passages' mkepisode buildManifestYaml(). */
export function buildVesselManifestYaml(vessel: VesselManifestInput): string {
  const lines = [
    `episode: ${vessel.number}`,
    `title: ${yamlScalar(vessel.title)}`,
    `slug: ${yamlScalar(vessel.slug)}`,
    `date: '${vessel.date}'`,
    "series: miadi-chronicle",
    `status: ${yamlScalar(vessel.status ?? "vessel")}`,
    `audience: ${vessel.audience ?? "community"}`,
    "type: chronicle-episode",
    `goal: ${yamlScalar(vessel.goal)}`,
    "references:",
    ...vessel.references.map((reference) => `  - ${yamlScalar(reference)}`),
  ]
  if (vessel.openedAs) {
    lines.push("opened_as:", `  branch: ${vessel.openedAs.branch}`)
    if (vessel.openedAs.of) lines.push(`  of: ${/^\d+$/.test(vessel.openedAs.of) ? Number(vessel.openedAs.of) : yamlScalar(vessel.openedAs.of)}`)
    // With another episode named, the lineage edge toward it carries these words.
    if (!vessel.openedAs.of || vessel.keepReason) lines.push(`  reason: ${yamlScalar(vessel.openedAs.reason)}`)
  }
  return `${lines.join("\n")}\n`
}

/**
 * The branch a caller answered, checked. A chapter is refused with the command
 * that opens one: it takes no episode number.
 */
export function parseBranchAnswer(raw: MintEpisodeInput["openedAs"]): EpisodeBranchAnswer | undefined {
  if (raw === undefined || raw === null) return undefined
  const branch = parseEpisodeBranch(raw.branch)
  if (!branch) throw new EpisodeServiceError("invalid_branch", `openedAs.branch must be ${EPISODE_BRANCHES.join(", ")} (got '${String(raw.branch)}')`)
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : ""
  if (!reason) throw new EpisodeServiceError("identity_required", "openedAs needs a reason: the sentence that says why this branch holds")
  const of = raw.of === undefined || raw.of === null || String(raw.of).trim() === "" ? undefined : parseEpisodeRef(String(raw.of).trim())
  if (branch === "chapter") {
    throw new EpisodeServiceError(
      "chapter_not_episode",
      `this is a chapter${of ? ` of episode ${of}` : ""}, so no episode is minted. Open it with: mkchapter --episode ${of ?? "<number>"} -t <title> --answers <what it answers in the episode's goal>`,
    )
  }
  if (!of && branch !== "separate") throw new EpisodeServiceError("identity_required", `openedAs ${branch} needs the other episode in 'of'`)
  return { branch, ...(of && branch !== "separate" ? { of } : {}), reason }
}

const ISSUE_REF = /^[\w.-]+\/[\w.-]+#\d+$/

export function findSourceIssue(references: string[]): string | undefined {
  return references.find((reference) => ISSUE_REF.test(reference))
}

// ── Context ─────────────────────────────────────────────────────────────────

/** `MIADI_CHRONICLE_MW_URL` is the wheel variable of record (chronicle commit 1900c1b, 2026-09-04). */
export function chronicleWheelUrl(env: NodeJS.ProcessEnv = process.env): string {
  return resolveMwUrl(env)
}

export interface EpisodeDoorContext {
  chronicleRoot: string
  inquiryRoot: string
  wheelUrl: string
  /** The review service origin reviews are read from (`MIADI_REVIEW_BASE_URL`). */
  reviewBaseUrl?: string
  /** Measured lazily from chronicleRoot when absent. */
  gitRoot?: string
  now?: () => Date
  fetchImpl?: typeof fetch
  /** Answers a distributed foundation packet by slug. Defaults to
   *  `MIADI_FOUNDATIONS_ROOT` on disk, else the app's `/api/foundations`. */
  foundationLookup?: FoundationLookup
}

export function resolveDoorContext(
  options: Partial<EpisodeDoorContext> = {},
  env: NodeJS.ProcessEnv = process.env,
): EpisodeDoorContext {
  const weave: WeaveEnv = resolveEnv(
    { chronicleRoot: options.chronicleRoot, inquiryRoot: options.inquiryRoot },
    env,
  )
  // Every door here reads or writes the Chronicle's memory (jgwill/Miadi#1264).
  refuseWithoutMemory(weave, "this door")
  return {
    chronicleRoot: weave.chronicleRoot,
    inquiryRoot: weave.inquiryRoot,
    wheelUrl: options.wheelUrl ?? chronicleWheelUrl(env),
    reviewBaseUrl: options.reviewBaseUrl ?? reviewBaseUrl(env),
    gitRoot: options.gitRoot,
    now: options.now,
    fetchImpl: options.fetchImpl,
  }
}

async function gitRootOf(context: EpisodeDoorContext): Promise<string> {
  if (context.gitRoot) return context.gitRoot
  context.gitRoot = await chronicleGitRoot(context.chronicleRoot)
  return context.gitRoot
}

function nowOf(context: EpisodeDoorContext): Date {
  return context.now ? context.now() : new Date()
}

// ── Number check (disk ∪ origin/main ∪ wheel) ───────────────────────────────

export interface NumberSighting {
  name: string
  seen: "disk" | "origin" | "wheel"
}

export interface NumberCheck {
  number: number
  taken: boolean
  existing: NumberSighting[]
  observed: string
  originAnswered: boolean
  wheelAnswered: boolean
}

interface KnownNames {
  disk: string[]
  origin: string[]
  wheel: string[]
  originAnswered: boolean
  wheelAnswered: boolean
  wheelObserved: string
  originObserved: string
}

async function wheelEpisodeNames(context: EpisodeDoorContext): Promise<{ ok: boolean; names: string[]; observed: string }> {
  const fetchImpl = context.fetchImpl ?? fetch
  const url =
    `${context.wheelUrl}/api/nodes?kind=chronicle_episode&parent_id=${encodeURIComponent("chronicle:miadi-chronicle")}&limit=5000`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), WHEEL_PROBE_TIMEOUT_MS)
  try {
    const response = await fetchImpl(url, { signal: controller.signal })
    if (!response.ok) return { ok: false, names: [], observed: `GET ${url}: HTTP ${response.status}` }
    const body = (await response.json()) as { nodes?: Array<{ id?: unknown }>; truncated?: unknown }
    const names = (body.nodes ?? [])
      .map((node) => (typeof node.id === "string" ? node.id.replace(/^chronicle:/, "") : ""))
      .filter(Boolean)
    const truncated = body.truncated === true ? " (TRUNCATED — the wheel did not return every card)" : ""
    return { ok: true, names, observed: `${names.length} wheel cards${truncated}` }
  } catch (error) {
    return { ok: false, names: [], observed: `wheel unreachable at ${url}: ${error instanceof Error ? error.message : String(error)}` }
  } finally {
    clearTimeout(timer)
  }
}

async function knownNames(context: EpisodeDoorContext, gitRoot: string): Promise<KnownNames> {
  let disk: string[] = []
  try {
    disk = await readdir(context.chronicleRoot)
  } catch {
    disk = []
  }
  const subdir = relative(gitRoot, context.chronicleRoot)
  const origin = await originTreeNames(gitRoot, subdir)
  const wheel = await wheelEpisodeNames(context)
  return {
    disk,
    origin: origin.names,
    wheel: wheel.names,
    originAnswered: origin.ok,
    wheelAnswered: wheel.ok,
    originObserved: origin.observed,
    wheelObserved: wheel.observed,
  }
}

function numberPattern(number: number): RegExp {
  return new RegExp(`-episode-0*${number}-`)
}



/**
 * Is `number` free everywhere the chronicle is known? Fetches origin first
 * (jgwill/Miadi#501) and lists the wheel (jgwill/Miadi#584). Read-only.
 */
export async function checkEpisodeNumber(
  context: EpisodeDoorContext,
  number: number,
  options: { skipFetch?: boolean } = {},
): Promise<NumberCheck> {
  const gitRoot = await gitRootOf(context)
  if (!options.skipFetch) await integrateOrigin(gitRoot, { dryRun: true })
  const known = await knownNames(context, gitRoot)
  const pattern = numberPattern(number)
  const existing: NumberSighting[] = []
  for (const name of known.disk) if (pattern.test(name)) existing.push({ name, seen: "disk" })
  for (const name of known.origin) if (pattern.test(name) && !existing.some((e) => e.name === name)) existing.push({ name, seen: "origin" })
  for (const name of known.wheel) if (pattern.test(name) && !existing.some((e) => e.name === name)) existing.push({ name, seen: "wheel" })
  const union = new Set([...known.disk, ...known.origin])
  const blind = [
    known.originAnswered ? "" : `origin unreadable (${known.originObserved})`,
    known.wheelAnswered ? "" : `wheel unreadable (${known.wheelObserved})`,
  ].filter(Boolean)
  const observed = existing.length
    ? `episode ${number} already resolves: ${existing.map((e) => `${e.name} [${e.seen}]`).join(", ")}`
    : `episode ${number} is free over ${union.size} names (disk ∪ origin/main) and ${known.wheel.length} wheel cards` +
      (blind.length ? `; ${blind.join("; ")}` : "")
  return {
    number,
    taken: existing.length > 0,
    existing,
    observed,
    originAnswered: known.originAnswered,
    wheelAnswered: known.wheelAnswered,
  }
}

export interface AllocationPreview {
  next: number
  max: number
  /** The last number of the main sequence; `next` continues it. */
  sequenceEnd: number
  /** Numbers at or above EPISODE_SEQUENCE_CEILING: taken, never continued. */
  beyond: number[]
  observed: string
  originAnswered: boolean
  wheelAnswered: boolean
}

/**
 * The number that continues the main sequence over disk ∪ origin/main ∪ wheel: the highest
 * number below EPISODE_SEQUENCE_CEILING (999), plus one. The block at or above it (999–1003)
 * stays taken and never sets the number (jgwill/Miadi#1083). Never fills a hole. Refuses when the wheel does not answer: an
 * allocation blind to the wheel is the #584 defect.
 */
export async function previewAllocation(
  context: EpisodeDoorContext,
  options: { skipFetch?: boolean } = {},
): Promise<AllocationPreview> {
  const gitRoot = await gitRootOf(context)
  if (!options.skipFetch) await integrateOrigin(gitRoot, { dryRun: true })
  const known = await knownNames(context, gitRoot)
  if (!known.wheelAnswered) {
    throw new EpisodeServiceError(
      "number_unverifiable",
      `cannot allocate a number while the wheel does not answer (${known.wheelObserved}); pass an explicit number or retry`,
    )
  }
  const sequence = episodeSequence(episodeNumbersOf([...known.disk, ...known.origin, ...known.wheel]))
  const beyond = sequence.beyond.length
    ? `; ${sequence.beyond.length} at or above ${sequence.ceiling} (${sequence.beyond[0]}${sequence.beyond.length > 1 ? `–${sequence.beyond[sequence.beyond.length - 1]}` : ""}) not continued`
    : ""
  if (sequence.next >= sequence.ceiling) {
    throw new EpisodeServiceError(
      "number_unverifiable",
      `the sequence has reached ${sequence.ceiling - 1}, its ceiling; pass an explicit number, or move MIADI_EPISODE_SEQUENCE_CEILING`,
    )
  }
  return {
    next: sequence.next,
    max: sequence.max,
    sequenceEnd: sequence.end,
    beyond: sequence.beyond,
    observed:
      `sequence ends at ${sequence.end} (max ${sequence.max}) over ${known.disk.length} disk names, ${known.origin.length} origin/main names, ${known.wheel.length} wheel cards` +
      beyond +
      (known.originAnswered ? "" : `; origin unreadable (${known.originObserved})`),
    originAnswered: known.originAnswered,
    wheelAnswered: known.wheelAnswered,
  }
}

// ── Vessel files and receipt ────────────────────────────────────────────────

export interface RegistrationOutcome {
  state: EpisodeNodeOutcome["state"] | "skipped" | "would-register"
  node_id: string
  url: string
  error?: string
  receiptWritten: boolean
}

async function registerAndReceipt(
  context: EpisodeDoorContext,
  episode: EpisodeIdentity,
  card: { title: string; goal: string; sourceIssue?: string },
  options: { dryRun?: boolean },
): Promise<RegistrationOutcome> {
  const node_id = episodeNodeId(episode.name)
  if (options.dryRun) {
    return { state: "would-register", node_id, url: context.wheelUrl, receiptWritten: false }
  }
  let outcome: EpisodeNodeOutcome
  try {
    outcome = await registerEpisodeNode(
      context.wheelUrl,
      {
        episodeName: episode.name,
        name: `Episode ${episode.number} — ${card.title}`,
        description: card.goal,
        sourceIssue: card.sourceIssue,
      },
      { fetchImpl: context.fetchImpl },
    )
  } catch (error) {
    outcome = { state: "pending", node_id, error: error instanceof Error ? error.message : String(error) }
  }
  const receipt: Record<string, unknown> = {
    state: outcome.state,
    node_id: outcome.node_id,
    timestamp: nowOf(context).toISOString(),
    url: context.wheelUrl,
  }
  if (outcome.error) receipt.error = outcome.error
  let receiptWritten = false
  try {
    await writeFile(join(episode.dir, MW_RECEIPT_BASENAME), `${JSON.stringify(receipt, null, 2)}\n`, "utf8")
    receiptWritten = true
  } catch {
    receiptWritten = false
  }
  return { state: outcome.state, node_id: outcome.node_id, url: context.wheelUrl, error: outcome.error, receiptWritten }
}

/**
 * The files the door itself knows to be the vessel's, relative to the git root:
 * manifest, receipt, the weave record, and each synced artefact copy. Never the
 * whole directory — a chapter someone is drafting there is not the door's.
 */
export async function vesselPaths(gitRoot: string, episode: EpisodeIdentity): Promise<string[]> {
  const rel = relative(gitRoot, episode.dir)
  const paths = [`${rel}/episode.yaml`, `${rel}/${MW_RECEIPT_BASENAME}`, `${rel}/inquiry/weave.yaml`]
  try {
    const weave = await readEpisodeWeave(episode.dir)
    for (const entry of weave?.inquiries ?? []) paths.push(`${rel}/inquiry/${entry.artefact}`)
  } catch {
    // an unreadable weave file is reported by status, not by landing
  }
  // A ceremony bound to the episode writes `ceremonies/<id>/notes.md` into the
  // vessel (Miadi's lib/chronicle-vessel.ts, gmtermux's episodes/store.js) and
  // is also included in a vessel recovery. Other files there stay hand-landed. #678
  try {
    for (const entry of await readdir(join(episode.dir, "ceremonies"), { withFileTypes: true })) {
      if (entry.isDirectory()) paths.push(`${rel}/ceremonies/${entry.name}/notes.md`)
    }
  } catch {
    // no ceremonies/ directory: nothing to add
  }
  // Images added through the room's door live under `images/` (one sub-folder
  // allowed), each with its record `<image>.yaml`; the door lands an image only
  // with its record. An image an agent rendered there without one (a draft, a
  // re-render) stays hand-landed. jgwill/Miadi#743.
  const walkImages = async (sub: string, depth: number): Promise<void> => {
    let entries
    try {
      entries = await readdir(join(episode.dir, sub), { withFileTypes: true })
    } catch {
      return
    }
    const names = new Set(entries.filter((entry) => entry.isFile()).map((entry) => entry.name))
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue
      if (entry.isDirectory() && depth < 1) await walkImages(`${sub}/${entry.name}`, depth + 1)
      else if (entry.isFile() && /\.(?:png|jpe?g|webp|gif|avif)$/i.test(entry.name) && names.has(`${entry.name}.yaml`)) {
        paths.push(`${rel}/${sub}/${entry.name}`, `${rel}/${sub}/${entry.name}.yaml`)
      }
    }
  }
  await walkImages("images", 0)
  return paths.filter((path) => existsSync(join(gitRoot, path)))
}

async function readManifestSummary(episode: EpisodeIdentity): Promise<{
  present: boolean
  status?: string
  title?: string
  goal?: string
  references?: string[]
}> {
  const path = join(episode.dir, "episode.yaml")
  if (!existsSync(path)) return { present: false }
  try {
    const parsed = parse(await readFile(path, "utf8")) as Record<string, unknown> | null
    return {
      present: true,
      status: typeof parsed?.status === "string" ? parsed.status : undefined,
      title: typeof parsed?.title === "string" ? parsed.title : undefined,
      goal: typeof parsed?.goal === "string" ? parsed.goal : undefined,
      references: Array.isArray(parsed?.references) ? parsed.references.map(String) : undefined,
    }
  } catch {
    return { present: true }
  }
}

async function closingFor(context: EpisodeDoorContext, folder: string): Promise<ClosingReport> {
  return proveEpisodeClosing(
    { chronicleRoot: context.chronicleRoot, gitRoot: await gitRootOf(context), wheelUrl: context.wheelUrl, fetchImpl: context.fetchImpl },
    folder,
  )
}

async function requirePreflight(gitRoot: string): Promise<void> {
  const preflight = await preflightChronicle(gitRoot)
  if (!preflight.ok) throw new EpisodeServiceError(preflight.code!, preflight.message!)
}

function commitBody(lead: string, references: string[]): string {
  const issue = findSourceIssue(references)
  const lines = [lead, ""]
  if (issue) lines.push(`Ref: ${issue}`)
  for (const reference of references) if (reference !== issue) lines.push(`Reference: ${reference}`)
  lines.push("", "Minted-By: miadi-api")
  return lines.join("\n")
}

// ── Resolve with the door's error taxonomy ──────────────────────────────────

export function parseEpisodeRef(raw: unknown): string {
  const ref = typeof raw === "string" ? raw.trim() : ""
  if (!ref) throw new EpisodeServiceError("invalid_ref", "episode reference is required (a number, epNNN, or a directory name)")
  if (ref.includes("/") || ref.includes("\\") || ref === "." || ref === "..") {
    throw new EpisodeServiceError("invalid_ref", `episode reference '${ref}' looks like a path — the door resolves numbers, epNNN, or directory names only`)
  }
  return ref
}

export async function resolveDoorEpisode(context: EpisodeDoorContext, ref: string): Promise<EpisodeIdentity> {
  // EpisodeResolutionError / AmbiguousEpisodeError pass through untouched so
  // the route maps them to 404 / 409 exactly as the attention door does.
  return resolveEpisode(context.chronicleRoot, parseEpisodeRef(ref))
}

// ── Status ──────────────────────────────────────────────────────────────────

export interface EpisodeStatus extends ClosingReport {
  identity: EpisodeIdentity
  manifest: Awaited<ReturnType<typeof readManifestSummary>>
  ok: boolean
}

export async function episodeDoorStatus(context: EpisodeDoorContext, ref: string): Promise<EpisodeStatus> {
  const identity = await resolveDoorEpisode(context, ref)
  const report = await closingFor(context, identity.name)
  return { ...report, identity, manifest: await readManifestSummary(identity), ok: closingIsProven(report) }
}

export interface VisitorEpisodeStatus extends Omit<EpisodeStatus, "closing" | "identity"> {
  identity: Omit<EpisodeIdentity, "dir">
  closing: StageWithoutHost[]
}

/** The same answer for a visitor: every stage and its state, nothing about the host (jgwill/Miadi#1361). */
export function statusForVisitor(status: EpisodeStatus): VisitorEpisodeStatus {
  const { number, slug, date, name, path } = status.identity
  return {
    episode: status.episode,
    ok: status.ok,
    identity: { number, slug, date, name, path: withoutHost(path) },
    manifest: status.manifest,
    closing: proofWithoutHost(status.closing),
    drift: status.drift,
    // The git commands are for someone on the host, and they name its folders. The door's own calls stay.
    owedActions: status.owedActions.filter((action) => action.startsWith("POST /api/")),
  }
}

// ── Land ────────────────────────────────────────────────────────────────────

export interface LandEpisodeInput {
  subject?: string
  body?: string
  dryRun?: boolean
  push?: boolean
}

export interface LandEpisodeResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  files: string[]
  landing: LandPathsResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

async function landIdentity(
  context: EpisodeDoorContext,
  identity: EpisodeIdentity,
  input: LandEpisodeInput,
  defaults: { subject: string; body: string },
): Promise<LandEpisodeResult> {
  const gitRoot = await gitRootOf(context)
  await requirePreflight(gitRoot)
  const files = await vesselPaths(gitRoot, identity)
  const landing = await landPaths({
    gitRoot,
    paths: files,
    subject: input.subject?.trim() || defaults.subject,
    body: input.body?.trim() || defaults.body,
    dryRun: input.dryRun,
    push: input.push,
  })
  const report = await closingFor(context, identity.name)
  return {
    ok: closingIsProven(report),
    dryRun: input.dryRun === true,
    identity,
    files,
    landing,
    closing: report.closing,
    drift: report.drift,
    owedActions: report.owedActions,
  }
}

export async function landEpisode(
  context: EpisodeDoorContext,
  ref: string,
  input: LandEpisodeInput = {},
): Promise<LandEpisodeResult> {
  const identity = await resolveDoorEpisode(context, ref)
  const manifest = await readManifestSummary(identity)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, () =>
    landIdentity(context, identity, input, {
      subject: `ep${identity.number ?? "?"}: ${manifest.title ?? identity.slug ?? identity.name}`,
      body: commitBody("Vessel landed through POST /api/chronicle/episodes/{ref}/land.", manifest.references ?? []),
    }),
  )
}

/** Land exactly one ceremony note after an authorized ceremony creation. */
export async function landCeremonyNote(
  context: EpisodeDoorContext,
  ref: string,
  ceremonyId: string,
  subject: string,
): Promise<LandPathsResult> {
  if (!/^[a-z0-9:._-]+$/i.test(ceremonyId) || ceremonyId === "." || ceremonyId === "..") {
    throw new EpisodeServiceError("invalid_ref", "ceremony id is not a safe path segment")
  }
  const identity = await resolveDoorEpisode(context, ref)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    await requirePreflight(gitRoot)
    const manifest = await readManifestSummary(identity)
    return landPaths({
      gitRoot,
      paths: [relative(gitRoot, join(identity.dir, "ceremonies", ceremonyId, "notes.md"))],
      subject,
      body: commitBody("Miadi Factory shares the ceremony note with other Chronicle hosts.", [...(manifest.references ?? []), "jgwill/Miadi#1229"]),
    })
  })
}

// ── Lineage ─────────────────────────────────────────────────────────────────

export interface LineageEdgeRequest {
  field: LineageField
  to: string
  relation: string
  /** When present, also author the reverse relates_to edge on the target with this prose. */
  reverse?: string
}

export interface LineageEdgeReport {
  field: LineageField
  from: string
  to: string
  manifest: Omit<AppendLineageEdgeResult, "before" | "after">
  wheel: LineageEdgeOutcome
}

export function parseLineageField(raw: unknown): LineageField {
  const field = lineageFieldOf(raw)
  if (!field) throw new EpisodeServiceError("invalid_field", `field must be ${LINEAGE_FIELDS.join(", ")} (got '${String(raw)}')`)
  return field
}

async function authorEdges(
  context: EpisodeDoorContext,
  from: EpisodeIdentity,
  edges: LineageEdgeRequest[],
  options: { dryRun?: boolean },
): Promise<LineageEdgeReport[]> {
  if (!hasEpisodeManifest(from.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(from.dir))
  }
  const reports: LineageEdgeReport[] = []
  for (const edge of edges) {
    const to = await resolveDoorEpisode(context, edge.to)
    if (!hasEpisodeManifest(to.dir) && edge.reverse !== undefined) {
      throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(to.dir))
    }
    const pairs: Array<{ field: LineageField; a: EpisodeIdentity; b: EpisodeIdentity; relation: string }> = [
      { field: edge.field, a: from, b: to, relation: edge.relation },
    ]
    if (edge.reverse !== undefined) pairs.push({ field: "relates_to", a: to, b: from, relation: edge.reverse })
    for (const pair of pairs) {
      const manifest = await appendLineageEdge({
        episodeYamlPath: join(pair.a.dir, "episode.yaml"),
        field: pair.field,
        target: { episode: pair.b.number, path: pair.b.path },
        relation: pair.relation,
        dryRun: options.dryRun,
      })
      const wheel = await projectLineageEdge(
        context.wheelUrl,
        {
          fromNodeId: episodeNodeId(pair.a.path),
          toNodeId: episodeNodeId(pair.b.path),
          relationshipType: pair.field,
          // The sentence the manifest holds: the caller's when appended, the existing one when already present.
          description: manifest.entry.relation,
        },
        { dryRun: options.dryRun, fetchImpl: context.fetchImpl },
      )
      const { before: _before, after: _after, ...rest } = manifest
      reports.push({ field: pair.field, from: pair.a.name, to: pair.b.name, manifest: rest, wheel })
    }
  }
  return reports
}

export interface AuthorLineageInput extends LineageEdgeRequest {
  land?: boolean
  dryRun?: boolean
}

export interface AuthorLineageResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  edges: LineageEdgeReport[]
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

export async function authorEpisodeLineage(
  context: EpisodeDoorContext,
  ref: string,
  input: AuthorLineageInput,
): Promise<AuthorLineageResult> {
  const relation = input.relation?.trim()
  if (!relation) throw new EpisodeServiceError("identity_required", "a lineage edge needs field, to, and a non-empty relation")
  const field = parseLineageField(input.field)
  parseEpisodeRef(input.to)
  const identity = await resolveDoorEpisode(context, ref)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const edges = await authorEdges(context, identity, [{ ...input, field, relation }], { dryRun: input.dryRun })
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      const targets = edges.map((edge) => edge.to).filter((name, index, all) => all.indexOf(name) === index)
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: lineage ${input.field} -> ${input.to}`,
        body: commitBody(`Lineage authored through POST /api/chronicle/episodes/{ref}/lineage.\n\nEdges: ${edges.map((e) => `${e.from} ${e.field} ${e.to}`).join("; ")}`, []),
      })
      // A reverse edge lives in the target's manifest; land that file too.
      if (input.reverse !== undefined && !input.dryRun) {
        for (const name of targets) {
          const target = await resolveDoorEpisode(context, name)
          await landIdentity(context, target, { dryRun: false }, {
            subject: `ep${target.number ?? "?"}: lineage relates_to -> ${identity.name}`,
            body: commitBody("Reverse lineage authored through POST /api/chronicle/episodes/{ref}/lineage.", []),
          })
        }
      }
    }
    const report = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(report) && edges.every((edge) => edge.wheel.state !== "pending"),
      dryRun: input.dryRun === true,
      identity,
      edges,
      landing,
      closing: report.closing,
      drift: report.drift,
      owedActions: report.owedActions,
    }
  })
}

// ── Inquiry (relate + sync + register weave) ────────────────────────────────

export interface WeaveInquiryInput {
  artefact: string
  issue?: string
  land?: boolean
  dryRun?: boolean
}

export interface WeaveInquiryReport {
  related: RelateResult
  synced: SyncResult
  registered?: RegisterResult
  registerError?: string
  artefactSide: string
}

export interface WeaveInquiryResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  inquiry: WeaveInquiryReport
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

export function parseArtefactName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : ""
  if (!name) throw new EpisodeServiceError("identity_required", "artefact is required (a directory name under the inquiry root)")
  if (name.includes("/") || name.includes("\\") || name.startsWith(".")) {
    throw new EpisodeServiceError("invalid_artefact", `artefact '${name}' must be a bare directory name under the inquiry root, not a path`)
  }
  return name
}

async function weaveInquiry(
  context: EpisodeDoorContext,
  identity: EpisodeIdentity,
  input: WeaveInquiryInput,
): Promise<WeaveInquiryReport> {
  const name = parseArtefactName(input.artefact)
  if (input.issue !== undefined && !ISSUE_REF.test(input.issue.trim())) {
    throw new EpisodeServiceError("invalid_reference", `issue '${input.issue}' must be owner/repo#N`)
  }
  let artefact
  try {
    artefact = resolveArtefact(context.inquiryRoot, name)
  } catch (error) {
    throw new EpisodeServiceError("invalid_artefact", error instanceof Error ? error.message : String(error))
  }
  const related = await relate({
    artefact,
    episode: identity,
    issue: input.issue?.trim(),
    now: context.now,
    dryRun: input.dryRun,
  })
  const synced = await syncArtefact(artefact.dir, identity.dir, {
    dryRun: input.dryRun,
    allowUnrelated: input.dryRun,
    now: context.now,
  })
  let registered: RegisterResult | undefined
  let registerError: string | undefined
  if (!input.dryRun) {
    try {
      registered = await registerEpisode(
        { ...resolveEnv({ chronicleRoot: context.chronicleRoot, inquiryRoot: context.inquiryRoot }), mwUrl: context.wheelUrl },
        identity,
        { now: context.now },
      )
    } catch (error) {
      registerError = error instanceof Error ? error.message : String(error)
    }
  }
  return {
    related,
    synced,
    registered,
    registerError,
    artefactSide: input.dryRun
      ? "not written (dry run)"
      : `written under ${artefact.dir} (.weave.yaml, AGENTS.md) — another repository; not committed by this door`,
  }
}

export async function weaveEpisodeInquiry(
  context: EpisodeDoorContext,
  ref: string,
  input: WeaveInquiryInput,
): Promise<WeaveInquiryResult> {
  const identity = await resolveDoorEpisode(context, ref)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const inquiry = await weaveInquiry(context, identity, input)
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: weave ${inquiry.related.artefact}`,
        body: commitBody("Inquiry woven and synced through POST /api/chronicle/episodes/{ref}/inquiry.", inquiry.related.issue ? [inquiry.related.issue] : []),
      })
    }
    const report = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(report) && !inquiry.registerError,
      dryRun: input.dryRun === true,
      identity,
      inquiry,
      landing,
      closing: report.closing,
      drift: report.drift,
      owedActions: report.owedActions,
    }
  })
}

// ── Review (a Miadi review enters the episode) ──────────────────────────────

/** The relation written when the caller names none: the episode discusses the review. */
export const DEFAULT_REVIEW_RELATION = "discusses"

/** What a review's ceremony answers when no opener was given. One string, so a dry run can promise it. */
export const NO_OPENER_REASON = "no ceremony opener was given (the app opens one for a signed-in person)"

/** What a review's ceremony answers when the caller asked for none (`ceremony: false`). Nothing is owed. */
export const DECLINED_REASON = "the caller asked for no ceremony (ceremony: false)"

/**
 * What a mint dry run would attach from its review. The review was read from
 * the service (a bad or missing review refuses the dry run); nothing was
 * written. `review` on a dry run stays null because nothing is attached.
 */
export interface ReviewAttachPreview {
  id: string
  url: string
  title: string
  /** The version the episode would record: the pinned one (`?v=N`), else the latest. */
  version: number
  latest_version: number
  /** The relation the live call would write; a new episode holds no earlier edge. */
  relation: string
  node_id: string
  edge_id: string
  /**
   * What the live call would report for the ceremony. `opener-runs` means the
   * caller gave an opener whose outcome depends on who it acts for; the Miadi
   * route replaces it with `opens` or `owed` because it knows the person.
   */
  ceremony: { expect: "opens" | "opener-runs" | "owed" | "skipped"; reason: string }
}

export function previewReviewAttach(
  episodeName: string,
  review: PublicReview,
  options: { relation?: string; hold?: boolean; declined?: boolean },
): ReviewAttachPreview {
  return {
    id: review.id,
    url: review.url,
    title: review.title,
    version: review.version,
    latest_version: review.latest_version,
    relation: options.relation ?? DEFAULT_REVIEW_RELATION,
    node_id: reviewNodeId(review.id),
    edge_id: `${episodeNodeId(episodeName)}:${reviewNodeId(review.id)}`,
    ceremony: options.declined
      ? { expect: "skipped", reason: DECLINED_REASON }
      : options.hold
      ? { expect: "opener-runs", reason: "the caller's opener runs after the episode is registered and the review is on the wheel" }
      : { expect: "owed", reason: NO_OPENER_REASON },
  }
}

/** What the app's hook answers about the ceremony that discusses the review. */
export type ReviewHold =
  | { state: "opened" | "already-open"; ceremony: string; circle?: string; note?: { relative_path: string; written: boolean; reason?: string }; manifestError?: string }
  | { state: "owed" | "skipped"; reason: string }

export interface AttachedReview {
  identity: EpisodeIdentity
  review: PublicReview
  entry: EpisodeReviewEntry
}

export interface AttachReviewInput {
  /** A review URL, its /json form, miadi-review:<uuid>, or the uuid. */
  review: string
  /** The intended contribution: completes "Episode <relation> Review" (Episode 345). */
  relation?: string
  obligations?: string[]
  land?: boolean
  dryRun?: boolean
  /**
   * Opens the ceremony that discusses the review. Runs after the manifest entry
   * and the wheel edge exist and before landing, so the ceremony note lands in
   * the same commit. The library holds no identity; the app does.
   */
  hold?: (attached: AttachedReview) => Promise<ReviewHold>
  /** false: the caller asked for no ceremony; it is reported skipped, never owed. */
  ceremony?: boolean
}

export interface ReviewReport {
  review: PublicReview
  entry: EpisodeReviewEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  wheel: ReviewProjection
  ceremony: ReviewHold
  /** Set when the caller's relation was not the one recorded, and why. */
  relationNote?: string
}

export interface AttachReviewResult extends ReviewReport {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

function asDoorError(error: unknown): never {
  if (error instanceof ReviewError) {
    const code = error.code === "review_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function reviewObligations(review: PublicReview, given?: string[]): string[] {
  const named = (given ?? []).map((line) => (typeof line === "string" ? line.trim() : "")).filter(Boolean)
  if (named.length) return named
  return [
    `Keep review ${review.id} version ${review.version} as the version this episode used`,
    "Return what the talking circle learns about the review to this episode",
  ]
}

function parseRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Review", e.g. uses-to-ground-vocabulary`)
  }
  return relation
}

/** Manifest entry, wheel node and edge, then the hold. Runs inside the chronicle lock. */
async function attachReview(
  context: EpisodeDoorContext,
  identity: EpisodeIdentity,
  review: PublicReview,
  input: Omit<AttachReviewInput, "review" | "land">,
): Promise<ReviewReport> {
  const manifestPath = join(identity.dir, "episode.yaml")
  let previous: EpisodeReviewEntry | undefined
  try {
    previous = readEpisodeReviews(parse(await readFile(manifestPath, "utf8")), { base: context.reviewBaseUrl }).find(
      (entry) => entry.id === review.id && entry.relation !== undefined,
    )
  } catch {
    previous = undefined
  }
  // One ordered pair is one edge on the wheel, and an edge someone made by hand
  // (Episodes 339-345) is kept. Its relation is the one the manifest records;
  // a relation the caller asked for that differs is reported, not written.
  const onWheel = await existingReviewRelation(context.wheelUrl, episodeNodeId(identity.path), review.id, { fetchImpl: context.fetchImpl })
  const asked = parseRelation(input.relation)
  const relation = onWheel ?? previous?.relation ?? asked ?? DEFAULT_REVIEW_RELATION
  const relationNote =
    asked && asked !== relation
      ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
      : undefined
  const first = await upsertEpisodeReview({
    episodeYamlPath: manifestPath,
    entry: {
      id: review.id,
      url: review.url,
      title: review.title,
      version: review.version,
      relation,
      added: nowOf(context).toISOString(),
    },
    dryRun: input.dryRun,
  }).catch(asDoorError)

  const wheel = await projectEpisodeReview(
    context.wheelUrl,
    { episodeNodeId: episodeNodeId(identity.path), review, relation: first.entry.relation ?? relation, obligations: reviewObligations(review, input.obligations) },
    { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
  )

  let ceremony: ReviewHold
  let entry = first.entry
  const filled = [...first.filled]
  if (first.entry.ceremony) {
    ceremony = { state: "already-open", ceremony: first.entry.ceremony, ...(first.entry.circle ? { circle: first.entry.circle } : {}) }
  } else if (input.dryRun) {
    ceremony = { state: "skipped", reason: "dry run" }
  } else if (input.ceremony === false) {
    ceremony = { state: "skipped", reason: DECLINED_REASON }
  } else if (wheel.node.state === "pending") {
    // The ceremony names the review node as its subject; the wheel refuses a subject it does not hold.
    ceremony = { state: "owed", reason: `the review node is not on the wheel yet (${wheel.node.error ?? "pending"}); repeat the call to open the ceremony` }
  } else if (!input.hold) {
    ceremony = { state: "owed", reason: NO_OPENER_REASON }
  } else {
    try {
      ceremony = await input.hold({ identity, review, entry: first.entry })
    } catch (error) {
      ceremony = { state: "owed", reason: error instanceof Error ? error.message : String(error) }
    }
    if (ceremony.state === "opened" || ceremony.state === "already-open") {
      // The ceremony exists on the wheel now. A manifest that cannot take its id
      // is reported beside it; the app's opener also finds it on the wheel by
      // subject, so a repeat never opens a second one.
      try {
        const second = await upsertEpisodeReview({
          episodeYamlPath: manifestPath,
          entry: { ...first.entry, ceremony: ceremony.ceremony, ...(ceremony.circle ? { circle: ceremony.circle } : {}) },
        })
        entry = second.entry
        filled.push(...second.filled)
      } catch (error) {
        ceremony = { ...ceremony, manifestError: error instanceof Error ? error.message : String(error) }
      }
    }
  }
  return {
    review,
    entry,
    manifest: { created: first.created, filled, wrote: first.wrote || filled.length > first.filled.length },
    wheel,
    ceremony,
    ...(relationNote ? { relationNote } : {}),
  }
}

/**
 * Add a Miadi review to an episode: read it from the review service, record it
 * in `episode.yaml`, relate it on the wheel, let the app open the talking
 * circle that discusses it, then land manifest and ceremony note together.
 * Repeating the call adds nothing; it opens a ceremony still owed.
 */
export async function attachEpisodeReview(
  context: EpisodeDoorContext,
  ref: string,
  input: AttachReviewInput,
): Promise<AttachReviewResult> {
  const base = context.reviewBaseUrl ?? reviewBaseUrl()
  let reviewRef
  try {
    reviewRef = requireReviewRef(input.review, base)
  } catch (error) {
    asDoorError(error)
  }
  parseRelation(input.relation)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const review = await fetchPublicReview(reviewRef, { fetchImpl: context.fetchImpl }).catch(asDoorError)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const report = await attachReview(context, identity, review, input)
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: review ${review.title}`,
        body: commitBody(
          `Review added through POST /api/chronicle/episodes/{ref}/reviews.\n\nReview: ${review.url} (version ${report.entry.version ?? review.version})` +
            (report.ceremony.state === "opened" ? `\nCeremony: ${report.ceremony.ceremony}` : ""),
          [],
        ),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok:
        closingIsProven(closing) &&
        report.wheel.node.state !== "pending" &&
        report.wheel.edge.state !== "pending" &&
        report.ceremony.state !== "owed",
      dryRun: input.dryRun === true,
      identity,
      ...report,
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

export interface EpisodeReviewView extends EpisodeReviewEntry {
  declared: "reviews" | "references"
  /** The newest version the service holds, when it answered. */
  latest_version?: number
  /** True when the review moved on past the version this episode used. */
  newer?: boolean
  error?: string
}

/** The reviews an episode holds, each checked against the service's latest version. */
export async function listEpisodeReviews(
  context: EpisodeDoorContext,
  ref: string,
  options: { live?: boolean } = {},
): Promise<{ identity: EpisodeIdentity; reviews: EpisodeReviewView[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  const base = context.reviewBaseUrl ?? reviewBaseUrl()
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  const observed = readEpisodeReviews(manifest, { base })
  if (options.live === false) return { identity, reviews: observed }
  const reviews = await Promise.all(
    observed.map(async (entry): Promise<EpisodeReviewView> => {
      try {
        const latest = await fetchPublicReview({ id: entry.id, url: entry.url, base }, { fetchImpl: context.fetchImpl, timeoutMs: 8_000 })
        return {
          ...entry,
          title: entry.title ?? latest.title,
          latest_version: latest.latest_version,
          newer: entry.version !== undefined && latest.latest_version > entry.version,
        }
      } catch (error) {
        return { ...entry, error: error instanceof Error ? error.message : String(error) }
      }
    }),
  )
  return { identity, reviews }
}

// ── Foundations (SPEC §10, jgwill/Miadi#713) ────────────────────────────────

export interface AttachFoundationInput {
  /** A packet slug or `miadi-foundation:<slug>`; for source `episode`, the topic under `foundations/`. */
  foundation: string
  /** `package` (default): a distributed packet. `episode`: one the episode wrote itself. */
  source?: FoundationSource
  /** Completes "Episode <relation> Foundation" (default: grounded-by). */
  relation?: string
  /**
   * A person is setting the relation: it replaces the one the manifest and
   * the wheel edge hold, instead of yielding to them. Needs `relation`.
   */
  replaceRelation?: boolean
  land?: boolean
  dryRun?: boolean
}

export interface AttachFoundationResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  packet: FoundationPacket
  entry: EpisodeFoundationEntry
  /** `replaced` names the keys a person's value replaced (`relation`). */
  manifest: { created: boolean; filled: string[]; replaced: string[]; wrote: boolean }
  wheel: FoundationProjection
  /** Set when the caller's relation was not the one recorded, and why. */
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

function defaultFoundationLookup(context: EpisodeDoorContext, env: NodeJS.ProcessEnv = process.env): FoundationLookup {
  if (context.foundationLookup) return context.foundationLookup
  if (env.MIADI_FOUNDATIONS_ROOT) return foundationLookupFromDir(env.MIADI_FOUNDATIONS_ROOT)
  return foundationLookupFromFront(env.MIADI_WEB_URL || "http://127.0.0.1:3335", { fetchImpl: context.fetchImpl })
}

function asFoundationDoorError(error: unknown): never {
  if (error instanceof FoundationError) {
    const code = error.code === "foundation_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function asNotebookDoorError(error: unknown): never {
  if (error instanceof NotebookError) {
    const code = error.code === "notebook_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function asPrototypeDoorError(error: unknown): never {
  if (error instanceof PrototypeError) {
    const code = error.code === "prototype_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function asTracingDoorError(error: unknown): never {
  if (error instanceof TracingError) {
    const code = error.code === "tracing_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function asRispecDoorError(error: unknown): never {
  if (error instanceof RispecError) {
    const code = error.code === "rispec_manifest_conflict" ? "invalid_field" : error.code
    throw new EpisodeServiceError(code, error.message)
  }
  throw error
}

function asCapabilityDoorError(error: unknown): never {
  if (error instanceof CapabilityHoldingError) throw new EpisodeServiceError("invalid_field", error.message)
  throw error
}

function parseCapabilityRelation(raw: unknown): CapabilityRelation | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  if (isCapabilityRelation(typeof raw === "string" ? raw.trim() : raw)) return (raw as string).trim() as CapabilityRelation
  throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be uses, revises or brings-into-being`)
}

function parseRispecRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Spec", e.g. is-specified-in or revises`)
  }
  return relation
}

function parseTracingRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Resource", e.g. is-traced-in`)
  }
  // An earlier name (is-scored-by) is written as its replacement (is-assessed-against).
  return canonicalTracingRelation(relation)
}

function parsePrototypeRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Prototype", e.g. is-prototyped-in`)
  }
  return relation
}

function parseNotebookRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Notebook", e.g. cites`)
  }
  return relation
}

function parseFoundationRelation(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const relation = typeof raw === "string" ? raw.trim() : ""
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(relation) || relation.length > 80) {
    throw new EpisodeServiceError("invalid_field", `relation '${String(raw)}' must be a kebab-case phrase completing "Episode <relation> Foundation", e.g. grounded-by`)
  }
  return relation
}

/**
 * Hold a foundation packet in an episode: record it under `foundations:` in
 * `episode.yaml` with the version read, put the packet node and the
 * episode→foundation edge on the wheel, then land. Repeating the call adds
 * nothing. An episode's own packet must already sit under `foundations/<topic>/`;
 * holding it takes it off `foundations_not_held:`. With `replaceRelation`,
 * the call also changes the relation of a packet already held.
 */
export async function attachEpisodeFoundation(
  context: EpisodeDoorContext,
  ref: string,
  input: AttachFoundationInput,
): Promise<AttachFoundationResult> {
  const source: FoundationSource = input.source === "episode" ? "episode" : "package"
  let slug: string
  try {
    slug = requireFoundationSlug(input.foundation)
  } catch (error) {
    asFoundationDoorError(error)
  }
  const asked = parseFoundationRelation(input.relation)
  if (input.replaceRelation && !asked) {
    throw new EpisodeServiceError("invalid_field", `relation is required to change what the episode uses '${slug}' for`)
  }
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  let packet: FoundationPacket
  if (source === "episode") {
    packet = await readEpisodePacket(identity.dir, slug).catch(asFoundationDoorError)
  } else {
    const found = await defaultFoundationLookup(context)(slug).catch((error: unknown) => {
      throw new EpisodeServiceError("foundation_unreachable", `foundation lookup failed: ${error instanceof Error ? error.message : String(error)}`)
    })
    if (!found) throw new EpisodeServiceError("foundation_not_found", `no foundation packet named '${slug}'`)
    packet = found
  }

  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const nodeEpisode = episodeNodeId(identity.path)
    const nodeId = foundationNodeId(slug, source === "episode" ? identity.name : undefined)
    let previous: EpisodeFoundationEntry | undefined
    try {
      previous = readEpisodeFoundations(parse(await readFile(manifestPath, "utf8"))).find(
        (entry) => entry.slug === slug && entry.source === source && entry.relation !== undefined,
      )
    } catch {
      previous = undefined
    }
    // One ordered pair is one edge on the wheel; a hand-made edge keeps its
    // relation, unless a person is setting it.
    const onWheel = input.replaceRelation
      ? undefined
      : await existingFoundationRelation(context.wheelUrl, nodeEpisode, nodeId, { fetchImpl: context.fetchImpl })
    const relation = input.replaceRelation ? asked! : onWheel ?? previous?.relation ?? asked ?? DEFAULT_FOUNDATION_RELATION
    const relationNote =
      asked && asked !== relation
        ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
        : undefined
    const upserted = await upsertEpisodeFoundation({
      episodeYamlPath: manifestPath,
      entry: {
        slug,
        source,
        ...(source === "package" && packet.version ? { version: packet.version } : {}),
        title: packet.title,
        ...(source === "episode" ? { path: episodeFoundationPath(slug) } : {}),
        relation,
        added: nowOf(context).toISOString(),
      },
      replaceRelation: input.replaceRelation,
      dryRun: input.dryRun,
    }).catch(asFoundationDoorError)
    const wheel = await projectEpisodeFoundation(
      context.wheelUrl,
      { episodeNodeId: nodeEpisode, episodeFolder: identity.name, packet, source, relation: upserted.entry.relation ?? relation },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl, relationWins: input.replaceRelation },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: foundation ${packet.title}${upserted.replaced.length > 0 ? ` ${relation}` : ""}`,
        body: commitBody(
          `Foundation held through POST /api/chronicle/episodes/{ref}/foundations.\n\nFoundation: ` +
            (source === "episode" ? `${episodeFoundationPath(slug)} (the episode's own packet)` : `miadi-foundation:${slug}${packet.version ? ` (@miadi/foundations ${packet.version})` : ""}`),
          [],
        ),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.node.state !== "pending" && wheel.edge.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      packet,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, replaced: upserted.replaced, wrote: upserted.wrote },
      wheel,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/**
 * The foundations an episode holds: what its manifest records, then every
 * packet it wrote under `foundations/<topic>/` that `foundations_not_held:`
 * does not name. `topics` is every packet the episode wrote, held or not.
 */
export async function listEpisodeFoundations(
  context: EpisodeDoorContext,
  ref: string,
): Promise<{ identity: EpisodeIdentity; foundations: ObservedEpisodeFoundation[]; topics: FoundationPacket[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  const topics = await listEpisodePacketTopics(identity.dir)
  return { identity, foundations: withFolderFoundations(readEpisodeFoundations(manifest), topics, readFoundationsNotHeld(manifest)), topics }
}

export interface RemoveFoundationInput {
  /** A packet slug or `miadi-foundation:<slug>`; for source `episode`, the topic under `foundations/`. */
  foundation: string
  source?: FoundationSource
  land?: boolean
  dryRun?: boolean
}

export interface RemoveFoundationResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  slug: string
  source: FoundationSource
  manifest: { removed: EpisodeFoundationEntry[]; notHeld: boolean; wrote: boolean }
  wheel: FoundationEdgeRemoval
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/**
 * Stop holding a foundation packet: take it out of `episode.yaml` and its
 * episode→foundation edge off the wheel, then land. An episode's own folder
 * and a `references:` citation stay; the packet goes on
 * `foundations_not_held:`, and holding it again takes it off. Removing what
 * the episode does not hold changes nothing.
 */
export async function removeEpisodeFoundation(
  context: EpisodeDoorContext,
  ref: string,
  input: RemoveFoundationInput,
): Promise<RemoveFoundationResult> {
  const source: FoundationSource = input.source === "episode" ? "episode" : "package"
  let slug: string
  try {
    slug = requireFoundationSlug(input.foundation)
  } catch (error) {
    asFoundationDoorError(error)
  }
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const changed = await removeEpisodeFoundationEntry({
      episodeYamlPath: join(identity.dir, "episode.yaml"),
      slug,
      source,
      keepFolderOut: source === "episode" && existsSync(join(identity.dir, episodeFoundationPath(slug))),
      dryRun: input.dryRun,
    }).catch(asFoundationDoorError)
    const wheel = await removeEpisodeFoundationEdge(
      context.wheelUrl,
      { episodeNodeId: episodeNodeId(identity.path), nodeId: foundationNodeId(slug, source === "episode" ? identity.name : undefined) },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false && changed.wrote) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: foundation ${slug} no longer held`,
        body: commitBody(
          `Foundation removed through DELETE /api/chronicle/episodes/{ref}/foundations.\n\nFoundation: ` +
            (source === "episode" ? `${episodeFoundationPath(slug)} (the episode's own packet, folder kept)` : `miadi-foundation:${slug}`),
          [],
        ),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      slug,
      source,
      manifest: { removed: changed.removed, notHeld: changed.notHeld, wrote: changed.wrote },
      wheel,
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

// ── Notebooks (jgwill/miadi-orchestration-kit#80, A1) ────────────────────────

export interface AttachNotebookInput {
  /** The Gemini Notebook URL, `miadi-notebook:<uuid>`, `notebook:<uuid>` or a bare uuid. */
  notebook: string
  /** Kebab-case phrase completing "Episode <relation> Notebook" (default: cites). */
  relation?: string
  /** Who made it, as the maker writes it. Kept only when the entry has none. */
  made_by?: string
  /** What the notebook was built from. Kept only when the entry has none. */
  sources?: string[]
  land?: boolean
  dryRun?: boolean
}

export interface AttachNotebookResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodeNotebookEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  wheel: NotebookProjection
  /** Each plan saved in the notebook's folder, as `media-plan:<card uuid>` (jgwill/Miadi#940). */
  plans: MediaPlanProjection[]
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/**
 * Hold a notebook in an episode: the manifest entry (filling only what a
 * hand-written entry lacks), the `notebook:<uuid>` node and the episode→notebook
 * edge on the wheel, and the landing. The folder under `captures/` is read for
 * its files and title when the episode keeps one; nothing is written there.
 */
export async function attachEpisodeNotebook(
  context: EpisodeDoorContext,
  ref: string,
  input: AttachNotebookInput,
): Promise<AttachNotebookResult> {
  let notebook: ReturnType<typeof requireNotebookRef>
  try {
    notebook = requireNotebookRef(input.notebook)
  } catch (error) {
    asNotebookDoorError(error)
  }
  const asked = parseNotebookRelation(input.relation)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const folder = await readNotebookFolder(identity.dir, notebook.id)

  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const nodeEpisode = episodeNodeId(identity.path)
    const nodeId = notebookNodeId(notebook.id)
    let previous: ObservedEpisodeNotebook | undefined
    try {
      previous = readEpisodeNotebooks(parse(await readFile(manifestPath, "utf8"))).find((entry) => entry.id === notebook.id)
    } catch {
      previous = undefined
    }
    // One ordered pair is one edge on the wheel; a hand-made edge keeps its relation.
    const onWheel = await existingNotebookRelation(context.wheelUrl, nodeEpisode, nodeId, { fetchImpl: context.fetchImpl })
    const relation = onWheel ?? previous?.relation ?? asked ?? DEFAULT_NOTEBOOK_RELATION
    const relationNote =
      asked && asked !== relation
        ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
        : undefined
    const sources = input.sources?.map((s) => s.trim()).filter(Boolean)
    const upserted = await upsertEpisodeNotebook({
      episodeYamlPath: manifestPath,
      entry: {
        id: notebook.id,
        url: notebook.url,
        ...(folder.path ? { path: folder.path } : {}),
        relation,
        ...(input.made_by?.trim() ? { made_by: input.made_by.trim() } : {}),
        ...(sources?.length ? { sources } : {}),
        ...(folder.files.length ? { files: folder.files } : {}),
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asNotebookDoorError)
    const wheel = await projectEpisodeNotebook(
      context.wheelUrl,
      { episodeNodeId: nodeEpisode, episodeFolder: identity.name, entry: upserted.entry, title: folder.title, relation: upserted.entry.relation ?? relation },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    const plans =
      wheel.node.state === "pending"
        ? []
        : await projectNotebookMediaPlans(
            context.wheelUrl,
            { notebookId: notebook.id, episodeFolder: identity.name, plans: await readNotebookMediaPlans(identity.dir, notebook.id) },
            { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
          )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: notebook ${folder.title ?? notebook.id.slice(0, 8)}`,
        body: commitBody(`Notebook held through POST /api/chronicle/episodes/{ref}/notebooks.\n\nNotebook: ${notebook.url}`, []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok:
        closingIsProven(closing) &&
        wheel.node.state !== "pending" &&
        wheel.edge.state !== "pending" &&
        plans.every((plan) => plan.node.state !== "pending" && plan.edges.every((edge) => edge.state !== "pending")),
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, wrote: upserted.wrote },
      wheel,
      plans,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** The notebooks an episode holds, as its manifest records them. */
export async function listEpisodeNotebooks(
  context: EpisodeDoorContext,
  ref: string,
): Promise<{ identity: EpisodeIdentity; notebooks: ObservedEpisodeNotebook[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  return { identity, notebooks: readEpisodeNotebooks(manifest) }
}

export async function listEpisodeStories(context: EpisodeDoorContext, ref: string) {
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) return { identity, stories: [] }
  const manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  return { identity, stories: readEpisodeStories(manifest) }
}

export async function attachEpisodeStory(context: EpisodeDoorContext, ref: string,
  input: { story: unknown; land?: boolean; dryRun?: boolean }) {
  const entry = toEpisodeStoryEntry(input.story)
  if (!entry) throw new EpisodeServiceError("invalid_field", "A story needs a store, an id, and for file stories an episode-relative path")
  entry.relation = episodeStoryRelation(entry)
  entry.added = nowOf(context).toISOString()
  const identity = await resolveDoorEpisode(context, ref)
  const gitRoot = await gitRootOf(context)
  const dryRun = input.dryRun === true
  const file = join(identity.dir, "episode.yaml")
  if (!hasEpisodeManifest(identity.dir)) throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  return withChronicleLock(gitRoot, async () => {
    if (input.land !== false) await requirePreflight(gitRoot)
    const record = await recordStory(file, entry, dryRun)
    const wheel = await projectStory(context.wheelUrl, episodeNodeId(identity.path), record.entry, { dryRun, fetchImpl: context.fetchImpl })
    const manifest = parse(await readFile(file, "utf8"))
    const landing = input.land === false ? undefined : await landPaths({
      gitRoot, paths: [relative(gitRoot, file)], dryRun,
      subject: "ep" + identity.number + ": hold " + (record.entry.title ?? entry.id),
      body: commitBody("Record the story this episode is told in.", manifest.references ?? []),
    })
    const landed = !landing || ["pushed", "would-push"].includes(landing.push.state)
    return { ok: landed && wheel.edge.state !== "pending" && !wheel.edge.note, dryRun,
      episode: { path: identity.name, number: identity.number }, ...record, wheel, landing }
  })
}

// ── Prototypes (jgwill/Miadi#769, A2) ───────────────────────────────────────

export interface AttachPrototypeInput {
  /** The slug or `miadi-prototype:<slug>`. */
  prototype: string
  /** The published address, https. */
  url: string
  title?: string
  /** The editing address: kept in the node's metadata only, never in episode.yaml. */
  editor?: string
  made_with?: string
  source?: string
  commit?: string
  issue?: string
  /** Kebab-case phrase completing "Episode <relation> Prototype" (default: is-prototyped-in). */
  relation?: string
  /** What the prototype reads live, as references. */
  reads?: string[]
  land?: boolean
  dryRun?: boolean
}

export interface AttachPrototypeResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodePrototypeEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  wheel: PrototypeProjection
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/**
 * Hold a prototype in an episode: the manifest entry (published address and
 * what the episode knows), the `prototype:<slug>` node with the editing
 * address in its metadata only, the episode→prototype edge, and the landing.
 */
export async function attachEpisodePrototype(
  context: EpisodeDoorContext,
  ref: string,
  input: AttachPrototypeInput,
): Promise<AttachPrototypeResult> {
  let slug: string
  let url: string
  let editor: string | undefined
  try {
    slug = requirePrototypeSlug(input.prototype)
    url = requirePrototypeUrl(input.url)
    editor = optionalEditorUrl(input.editor)
    assertDistinctPrototypeAddresses(url, editor)
  } catch (error) {
    asPrototypeDoorError(error)
  }
  const asked = parsePrototypeRelation(input.relation)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }

  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const nodeEpisode = episodeNodeId(identity.path)
    const nodeId = prototypeNodeId(slug)
    let previous: ObservedEpisodePrototype | undefined
    try {
      previous = readEpisodePrototypes(parse(await readFile(manifestPath, "utf8"))).find((entry) => entry.id === slug)
    } catch {
      previous = undefined
    }
    const onWheel = await existingPrototypeRelation(context.wheelUrl, nodeEpisode, nodeId, { fetchImpl: context.fetchImpl })
    const relation = onWheel ?? previous?.relation ?? asked ?? DEFAULT_PROTOTYPE_RELATION
    const relationNote =
      asked && asked !== relation
        ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
        : undefined
    const text = (value?: string) => (value?.trim() ? value.trim() : undefined)
    const reads = input.reads?.map((r) => r.trim()).filter(Boolean)
    const upserted = await upsertEpisodePrototype({
      episodeYamlPath: manifestPath,
      entry: {
        id: slug,
        ...(text(input.title) ? { title: text(input.title) } : {}),
        url,
        ...(text(input.made_with) ? { made_with: text(input.made_with) } : {}),
        ...(text(input.source) ? { source: text(input.source) } : {}),
        ...(text(input.commit) ? { commit: text(input.commit) } : {}),
        ...(text(input.issue) ? { issue: text(input.issue) } : {}),
        relation,
        ...(reads?.length ? { reads } : {}),
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asPrototypeDoorError)
    const wheel = await projectEpisodePrototype(
      context.wheelUrl,
      { episodeNodeId: nodeEpisode, episodeFolder: identity.name, entry: upserted.entry, editor, relation: upserted.entry.relation ?? relation },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: prototype ${upserted.entry.title ?? slug}`,
        body: commitBody(`Prototype held through POST /api/chronicle/episodes/{ref}/prototypes.\n\nPrototype: miadi-prototype:${slug} (${url})`, upserted.entry.issue ? [upserted.entry.issue] : []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.node.state !== "pending" && wheel.edge.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, wrote: upserted.wrote },
      wheel,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** A prototype as the door lists it: the manifest entry, plus the editing address for a viewer who may edit. */
export type ListedEpisodePrototype = ObservedEpisodePrototype & { editor?: string }

/**
 * The prototypes an episode holds. With `includeEditor`, each one's editing
 * address is read from its wheel node; the caller has checked the viewer
 * before asking, because that address is for people who may edit the episode.
 */
export async function listEpisodePrototypes(
  context: EpisodeDoorContext,
  ref: string,
  options: { includeEditor?: boolean } = {},
): Promise<{ identity: EpisodeIdentity; prototypes: ListedEpisodePrototype[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  const held = readEpisodePrototypes(manifest)
  if (!options.includeEditor) return { identity, prototypes: held }
  const prototypes: ListedEpisodePrototype[] = []
  for (const entry of held) {
    const editor = await prototypeEditorUrl(context.wheelUrl, entry.id, { fetchImpl: context.fetchImpl })
    prototypes.push(editor ? { ...entry, editor } : entry)
  }
  return { identity, prototypes }
}

// ── Decompositions (jgwill/Miadi#778) ─────────────────────────────────────

export interface AttachPdeInput {
  /** The PDE's uuid, or `miadi-pde:<uuid>`. */
  pde: string
  /** The repository holding a PDE kept outside the episode, `owner/repo`. */
  repo?: string
  /** The PDE folder, relative to `repo`, or to the episode folder when no repo is named. */
  path?: string
  commit?: string
  title?: string
  engine?: string
  model?: string
  session?: string
  issue?: string
  relation?: string
  land?: boolean
  dryRun?: boolean
}

export interface AttachPdeResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodePdeEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

function asPdeDoorError(error: unknown): never {
  if (error instanceof PdeError) {
    throw new EpisodeServiceError(error.code === "pde_manifest_conflict" ? "invalid_field" : "invalid_pde", error.message)
  }
  throw error
}

const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const REPO_NAME = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

/**
 * Hold a PDE in an episode under `pdes:`. A PDE inside the episode's own
 * `.pde/` is held without this; declaring it adds what the folder does not say
 * (a title, an issue, the relation). A PDE kept in a repository needs its repo
 * and its path in that repository. No wheel node is written yet.
 */
export async function attachEpisodePde(context: EpisodeDoorContext, ref: string, input: AttachPdeInput): Promise<AttachPdeResult> {
  const text = (value?: string) => (value?.trim() ? value.trim() : undefined)
  let uuid: string
  try {
    uuid = requirePdeUuid(input.pde)
    if (text(input.repo) && !REPO_NAME.test(text(input.repo)!)) throw new PdeError("invalid_pde", `repo '${input.repo}' must be owner/repo`)
    if (text(input.repo) && !text(input.path)) throw new PdeError("invalid_pde", "a PDE kept in a repository needs its path in that repository")
    if (text(input.path) && !isRelativePdePath(text(input.path))) throw new PdeError("invalid_pde", `path '${input.path}' must be relative to its repository or to the episode folder`)
    if (text(input.relation) && !KEBAB.test(text(input.relation)!)) throw new PdeError("invalid_pde", `relation '${input.relation}' must be a kebab-case phrase completing "Episode <relation> PDE"`)
  } catch (error) {
    asPdeDoorError(error)
  }
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const upserted = await upsertEpisodePde({
      episodeYamlPath: manifestPath,
      entry: {
        uuid,
        ...(text(input.title) ? { title: text(input.title) } : {}),
        ...(text(input.repo) ? { repo: text(input.repo) } : {}),
        ...(text(input.path) ? { path: text(input.path)!.replace(/^(\.\/)+/, "").replace(/\/+$/, "") } : {}),
        ...(text(input.commit) ? { commit: text(input.commit) } : {}),
        ...(text(input.engine) ? { engine: text(input.engine) } : {}),
        ...(text(input.model) ? { model: text(input.model) } : {}),
        ...(text(input.session) ? { session: text(input.session) } : {}),
        ...(text(input.issue) ? { issue: text(input.issue) } : {}),
        relation: text(input.relation) ?? DEFAULT_PDE_RELATION,
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asPdeDoorError)
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: decomposition ${upserted.entry.title ?? uuid.slice(0, 8)}`,
        body: commitBody(
          `Decomposition held through POST /api/chronicle/episodes/{ref}/pdes.\n\nPDE: miadi-pde:${uuid}${upserted.entry.repo ? ` (${upserted.entry.repo}:${upserted.entry.path})` : ""}`,
          upserted.entry.issue ? [upserted.entry.issue] : [],
        ),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing),
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, wrote: upserted.wrote },
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** A PDE as the door lists it: what the episode's folder holds, merged with what its manifest declares. */
export interface ListedEpisodePde extends EpisodePdeEntry {
  /** `folder` when it sits in the episode's own `.pde/`, `declared` when only the manifest names it. */
  held: "folder" | "declared"
  /** Where the manifest names it, when it does. */
  declared?: ObservedEpisodePde["declared"]
  /** The folder's `YYMMDDHHmm`. */
  stamp?: string
  /** When the decomposition was made. */
  made?: string
  /** For a nested PDE, the uuid of the PDE it was decomposed from. */
  parent?: string
}

/**
 * The PDEs an episode holds: every one in its own `.pde/` (parents before
 * children, oldest first), each enriched by what the manifest declares for the
 * same uuid, then the ones only the manifest names.
 */
export async function listEpisodePdes(context: EpisodeDoorContext, ref: string): Promise<{ identity: EpisodeIdentity; pdes: ListedEpisodePde[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  const declared = new Map(readEpisodePdes(manifest).map((entry) => [entry.uuid, entry]))
  const pdes: ListedEpisodePde[] = []
  for (const found of await readEpisodePdeFolder(identity.dir)) {
    const listed: ListedEpisodePde = { ...found, held: "folder" }
    const named = declared.get(found.uuid)
    if (named) {
      declared.delete(found.uuid)
      // The folder says what was made; the manifest adds what a person said about it, and its title wins.
      const into = listed as unknown as Record<string, unknown>
      for (const key of PDE_ENTRY_KEYS) if (named[key] !== undefined && (key === "title" || into[key] === undefined)) into[key] = named[key]
      listed.declared = named.declared
    }
    pdes.push(listed)
  }
  for (const named of declared.values()) {
    const { declared: where, ...entry } = named
    pdes.push({ ...entry, held: "declared", declared: where })
  }
  return { identity, pdes }
}

// ── Tracing (jgwill/Miadi#769, A3) ─────────────────────────────────────────

export interface AttachTracingInput {
  /** `miadi-tracing:<domain>/<resource>/<id>[@<version>]`; or give the three fields. */
  reference?: string
  domain?: string
  resource?: string
  id?: string
  /** The resource's name at the provider, kept so the room can show it without a key. */
  name?: string
  version?: number | string
  label?: string
  session?: string
  /** Kebab-case phrase completing "Episode <relation> Resource" (default per resource). */
  relation?: string
  /** The doorway: what a story-domain resource drew on. */
  backstage?: string[]
  /** The provider's page for the resource: kept on the node, shown to people who may edit. */
  ui_url?: string
  land?: boolean
  dryRun?: boolean
}

export interface AttachTracingResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodeTracingEntry
  manifest: { created: boolean; filled: string[]; advanced?: { from: number; to: number }; wrote: boolean }
  wheel: TracingProjection
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/**
 * Hold a tracing resource in an episode: the manifest entry (domain, resource,
 * id, name, version, label, session, relation, backstage), the
 * `tracing:<domain>/<resource>/<id>` node with the provider and, when given,
 * the provider's page in its metadata, the episode→resource edge, the landing.
 */
export async function attachEpisodeTracing(
  context: EpisodeDoorContext,
  ref: string,
  input: AttachTracingInput,
): Promise<AttachTracingResult> {
  let target: ReturnType<typeof requireTracingRef>
  let uiUrl: string | undefined
  try {
    target = requireTracingRef(input)
    uiUrl = optionalUiUrl(input.ui_url)
  } catch (error) {
    asTracingDoorError(error)
  }
  const asked = parseTracingRelation(input.relation)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }

  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const nodeEpisode = episodeNodeId(identity.path)
    const nodeId = tracingNodeId(target.domain, target.resource, target.id)
    const key = tracingKey(target.domain, target.resource, target.id)
    let previous: ObservedEpisodeTracing | undefined
    try {
      previous = readEpisodeTracing(parse(await readFile(manifestPath, "utf8"))).find((entry) => tracingKey(entry.domain, entry.resource, entry.id) === key)
    } catch {
      previous = undefined
    }
    const onWheel = await existingTracingRelation(context.wheelUrl, nodeEpisode, nodeId, { fetchImpl: context.fetchImpl })
    const relation = onWheel ?? previous?.relation ?? asked ?? defaultTracingRelation(target.resource)
    const relationNote =
      asked && asked !== relation
        ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
        : undefined
    const text = (value?: string) => (value?.trim() ? value.trim() : undefined)
    const backstage = input.backstage?.map((b) => b.trim()).filter(Boolean)
    const upserted = await upsertEpisodeTracing({
      episodeYamlPath: manifestPath,
      entry: {
        domain: target.domain,
        resource: target.resource,
        id: target.id,
        ...(text(input.name) && text(input.name) !== target.id ? { name: text(input.name) } : {}),
        ...(target.version !== undefined ? { version: target.version } : {}),
        ...(text(input.label) ? { label: text(input.label) } : {}),
        ...(text(input.session) ? { session: text(input.session) } : {}),
        relation,
        ...(backstage?.length ? { backstage } : {}),
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asTracingDoorError)
    const wheel = await projectEpisodeTracing(
      context.wheelUrl,
      { episodeNodeId: nodeEpisode, episodeFolder: identity.name, entry: upserted.entry, provider: tracingProviderName(), uiUrl, relation: upserted.entry.relation ?? relation },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: ${target.resource} ${upserted.entry.name ?? target.id} (${target.domain})`,
        body: commitBody(`Tracing resource held through POST /api/chronicle/episodes/{ref}/tracing.\n\nResource: miadi-tracing:${key}`, []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.node.state !== "pending" && wheel.edge.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, ...(upserted.advanced ? { advanced: upserted.advanced } : {}), wrote: upserted.wrote },
      wheel,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** A resource as the door lists it: the manifest entry, plus the provider's page for a viewer who may edit. */
export type ListedEpisodeTracing = ObservedEpisodeTracing & { ui_url?: string }

/** The tracing resources an episode holds. With `includeLinks`, each one's provider page is read from its node. */
export async function listEpisodeTracing(
  context: EpisodeDoorContext,
  ref: string,
  options: { includeLinks?: boolean } = {},
): Promise<{ identity: EpisodeIdentity; tracing: ListedEpisodeTracing[]; provider: string }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  const held = readEpisodeTracing(manifest)
  const provider = tracingProviderName()
  if (!options.includeLinks) return { identity, tracing: held, provider }
  const tracing: ListedEpisodeTracing[] = []
  for (const entry of held) {
    const ui = await tracingUiUrl(context.wheelUrl, entry, { fetchImpl: context.fetchImpl })
    tracing.push(ui ? { ...entry, ui_url: ui } : entry)
  }
  return { identity, tracing, provider }
}

// ── Specs (jgwill/Miadi#769, A4) ───────────────────────────────────────────

export interface AttachRispecInput {
  /** `rise://<owner>/<repo>/<path>[@<commit>]`, or a host path of a known checkout. */
  spec: string
  title?: string
  commit?: string
  /** Kebab-case phrase completing "Episode <relation> Spec" (default: is-specified-in). */
  relation?: string
  derived_from?: string
  system?: string
  land?: boolean
  dryRun?: boolean
}

export interface AttachRispecResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodeRispecEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  wheel: RispecProjection
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/** Hold a RISE specification in an episode: the manifest entry, the `rise:` node, the edge, the landing. */
export async function attachEpisodeRispec(context: EpisodeDoorContext, ref: string, input: AttachRispecInput): Promise<AttachRispecResult> {
  let spec: ReturnType<typeof requireRiseRef>
  try {
    spec = requireRiseRef(input.spec)
  } catch (error) {
    asRispecDoorError(error)
  }
  const asked = parseRispecRelation(input.relation)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    const nodeEpisode = episodeNodeId(identity.path)
    const nodeId = riseNodeId(spec)
    const address = riseReference(spec.owner, spec.repo, spec.path)
    let previous: ObservedEpisodeRispec | undefined
    try {
      previous = readEpisodeRispecs(parse(await readFile(manifestPath, "utf8"))).find((entry) => entry.ref === address)
    } catch {
      previous = undefined
    }
    const onWheel = await existingRispecRelation(context.wheelUrl, nodeEpisode, nodeId, { fetchImpl: context.fetchImpl })
    const relation = onWheel ?? previous?.relation ?? asked ?? DEFAULT_RISPEC_RELATION
    const relationNote =
      asked && asked !== relation
        ? `asked for '${asked}', kept '${relation}': ${onWheel ? "the wheel already holds that edge" : "the episode already recorded that relation"}`
        : undefined
    const text = (value?: string) => (value?.trim() ? value.trim() : undefined)
    const upserted = await upsertEpisodeRispec({
      episodeYamlPath: manifestPath,
      entry: {
        ref: address,
        ...(text(input.title) ? { title: text(input.title) } : {}),
        ...(text(input.commit) ?? spec.commit ? { commit: text(input.commit) ?? spec.commit } : {}),
        relation,
        ...(text(input.derived_from) ? { derived_from: text(input.derived_from) } : {}),
        ...(text(input.system) ? { system: text(input.system) } : {}),
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asRispecDoorError)
    const wheel = await projectEpisodeRispec(
      context.wheelUrl,
      { episodeNodeId: nodeEpisode, episodeFolder: identity.name, ref: spec, entry: upserted.entry, relation: upserted.entry.relation ?? relation },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: spec ${upserted.entry.title ?? spec.path}`,
        body: commitBody(`Specification held through POST /api/chronicle/episodes/{ref}/rispecs.\n\nSpec: ${address}${upserted.entry.commit ? `@${upserted.entry.commit}` : ""}`, []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.node.state !== "pending" && wheel.edge.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, wrote: upserted.wrote },
      wheel,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** The specs an episode holds, as its manifest records them. */
export async function listEpisodeRispecs(context: EpisodeDoorContext, ref: string): Promise<{ identity: EpisodeIdentity; rispecs: ObservedEpisodeRispec[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  return { identity, rispecs: readEpisodeRispecs(manifest) }
}

// ── Capabilities (Episode 568, EpisodeCapabilityHolding) ───────────────────

export interface AttachCapabilityInput {
  /** `miadi-capability:<owner>/<repo>/<kind>/<name>`, `//` accepted. */
  capability: string
  /** `uses` (default), `revises` or `brings-into-being`. */
  relation?: string
  /** The version the episode used, or released. */
  version?: string
  /** What did the work: `owner/repo#n`, `owner/repo@<sha>`, `session:<uuid>`, `npm:<pkg>@<v>`. */
  evidence?: string[]
  title?: string
  land?: boolean
  dryRun?: boolean
}

export interface AttachCapabilityResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  entry: EpisodeCapabilityEntry
  manifest: { created: boolean; filled: string[]; wrote: boolean }
  wheel: CapabilityProjection
  relationNote?: string
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

/** Hold a capability in an episode: the manifest entry for this version, the capability node, the edge, the landing. */
export async function attachEpisodeCapability(context: EpisodeDoorContext, ref: string, input: AttachCapabilityInput): Promise<AttachCapabilityResult> {
  let capability: ReturnType<typeof requireCapabilityRef>
  try {
    capability = requireCapabilityRef(input.capability)
  } catch (error) {
    asCapabilityDoorError(error)
  }
  const asked = parseCapabilityRelation(input.relation)
  const version = input.version?.trim() || undefined
  if (version !== undefined && !isCapabilityVersion(version)) {
    throw new EpisodeServiceError("invalid_field", `version '${input.version}' is not a version (e.g. 0.5.1)`)
  }
  const evidence = [...new Set((input.evidence ?? []).map((e) => (typeof e === "string" ? e.trim() : "")).filter(Boolean))]
  const refused = evidence.find((e) => !isCapabilityEvidence(e))
  if (refused !== undefined) {
    throw new EpisodeServiceError("invalid_field", `evidence '${refused}' must be one reference without spaces: owner/repo#n, owner/repo@<sha>, session:<uuid>, npm:<package>@<version>`)
  }
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const manifestPath = join(identity.dir, "episode.yaml")
    let held: EpisodeCapabilityEntry[] = []
    try {
      held = readEpisodeCapabilities(parse(await readFile(manifestPath, "utf8")))
    } catch {
      held = []
    }
    const previous = held.find((e) => capabilityHoldingKey(e) === capabilityHoldingKey({ capability: capability.reference, version }))
    const relation = previous?.relation ?? asked ?? DEFAULT_CAPABILITY_RELATION
    const relationNote = asked && asked !== relation ? `asked for '${asked}', kept '${relation}': the episode already recorded that relation for ${capability.reference}${version ? ` at ${version}` : ""}` : undefined
    const title = input.title?.trim() || undefined
    const upserted = await upsertEpisodeCapability({
      episodeYamlPath: manifestPath,
      entry: {
        capability: capability.reference,
        relation,
        ...(version ? { version } : {}),
        ...(evidence.length > 0 ? { evidence } : {}),
        ...(title ? { title } : {}),
        added: nowOf(context).toISOString(),
      },
      dryRun: input.dryRun,
    }).catch(asCapabilityDoorError)
    const wheel = await projectEpisodeCapability(
      context.wheelUrl,
      { episodeNodeId: episodeNodeId(identity.path), episodeFolder: identity.name, ...(identity.number !== undefined ? { episodeNumber: identity.number } : {}), ref: capability, entry: upserted.entry },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: ${upserted.entry.relation} ${capability.name}${upserted.entry.version ? ` ${upserted.entry.version}` : ""}`,
        body: commitBody(
          `Capability held through POST /api/chronicle/episodes/{ref}/capabilities.\n\nCapability: ${capability.reference}\nRelation: ${upserted.entry.relation}${upserted.entry.version ? `\nVersion: ${upserted.entry.version}` : ""}${upserted.entry.evidence?.length ? `\nEvidence: ${upserted.entry.evidence.join(", ")}` : ""}`,
          [],
        ),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.node.state !== "pending" && wheel.edge.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      entry: upserted.entry,
      manifest: { created: upserted.created, filled: upserted.filled, wrote: upserted.wrote },
      wheel,
      ...(relationNote ? { relationNote } : {}),
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** The capabilities an episode holds, as its manifest records them: one entry per capability and version. */
export async function listEpisodeCapabilities(context: EpisodeDoorContext, ref: string): Promise<{ identity: EpisodeIdentity; capabilities: EpisodeCapabilityEntry[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  let manifest: unknown = null
  try {
    manifest = parse(await readFile(join(identity.dir, "episode.yaml"), "utf8"))
  } catch {
    manifest = null
  }
  return { identity, capabilities: readEpisodeCapabilities(manifest) }
}

export interface CorrectCapabilityInput {
  capability: string
  /** The holding's version; for a removal, absent means every holding of the capability. */
  version?: string
  land?: boolean
  dryRun?: boolean
}

export interface AmendCapabilityInput extends CorrectCapabilityInput {
  relation?: string
  /** Replaces the holding's evidence as given. */
  evidence?: string[]
  title?: string
}

export interface CorrectCapabilityResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  capability: string
  manifest: { removed?: EpisodeCapabilityEntry[]; entry?: EpisodeCapabilityEntry; changed?: string[]; remaining: EpisodeCapabilityEntry[]; wrote: boolean }
  wheel: CapabilityEdgeReconcile
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

function correctionVersion(raw: string | undefined): string | undefined {
  const version = raw?.trim() || undefined
  if (version !== undefined && !isCapabilityVersion(version)) throw new EpisodeServiceError("invalid_field", `version '${raw}' is not a version (e.g. 0.5.1)`)
  return version
}

/**
 * Correct what an episode holds of a capability (P19): stop holding it at one
 * version, or at every version, and take the episode→capability edge off the
 * wheel once no holding of it remains. Removing what the episode does not
 * hold still reconciles the edge, which is how an edge left by a hand edit of
 * the manifest is cleared. Lands what changed.
 */
export async function removeEpisodeCapability(context: EpisodeDoorContext, ref: string, input: CorrectCapabilityInput): Promise<CorrectCapabilityResult> {
  let capability: ReturnType<typeof requireCapabilityRef>
  try {
    capability = requireCapabilityRef(input.capability)
  } catch (error) {
    asCapabilityDoorError(error)
  }
  const version = correctionVersion(input.version)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const changed = await removeEpisodeCapabilityEntries({ episodeYamlPath: join(identity.dir, "episode.yaml"), capability: capability.reference, ...(version ? { version } : {}), dryRun: input.dryRun }).catch(asCapabilityDoorError)
    const wheel = await reconcileEpisodeCapabilityEdge(
      context.wheelUrl,
      { episodeNodeId: episodeNodeId(identity.path), episodeFolder: identity.name, ...(identity.number !== undefined ? { episodeNumber: identity.number } : {}), ref: capability, held: changed.remaining },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false && changed.wrote) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: ${capability.name}${version ? ` ${version}` : ""} no longer held`,
        body: commitBody(`Capability holding removed through DELETE /api/chronicle/episodes/{ref}/capabilities.\n\nCapability: ${capability.reference}${version ? `\nVersion: ${version}` : "\nVersions: all"}`, []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      capability: capability.reference,
      manifest: { removed: changed.removed, remaining: changed.remaining, wrote: changed.wrote },
      wheel,
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/**
 * Correct one holding (P19): its relation, its evidence (replaced as given)
 * or its title, then make the edge carry the first holding's relation. Refuses
 * a holding the episode does not have.
 */
export async function amendEpisodeCapability(context: EpisodeDoorContext, ref: string, input: AmendCapabilityInput): Promise<CorrectCapabilityResult> {
  let capability: ReturnType<typeof requireCapabilityRef>
  try {
    capability = requireCapabilityRef(input.capability)
  } catch (error) {
    asCapabilityDoorError(error)
  }
  const version = correctionVersion(input.version)
  const relation = parseCapabilityRelation(input.relation)
  const evidence = input.evidence === undefined ? undefined : [...new Set(input.evidence.map((e) => (typeof e === "string" ? e.trim() : "")).filter(Boolean))]
  const refused = evidence?.find((e) => !isCapabilityEvidence(e))
  if (refused !== undefined) throw new EpisodeServiceError("invalid_field", `evidence '${refused}' must be one reference without spaces`)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const changed = await amendEpisodeCapabilityEntry({
      episodeYamlPath: join(identity.dir, "episode.yaml"),
      capability: capability.reference,
      ...(version ? { version } : {}),
      ...(relation ? { relation } : {}),
      ...(evidence ? { evidence } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      dryRun: input.dryRun,
    }).catch(asCapabilityDoorError)
    const wheel = await reconcileEpisodeCapabilityEdge(
      context.wheelUrl,
      { episodeNodeId: episodeNodeId(identity.path), episodeFolder: identity.name, ...(identity.number !== undefined ? { episodeNumber: identity.number } : {}), ref: capability, held: changed.held },
      { dryRun: input.dryRun, fetchImpl: context.fetchImpl },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false && changed.wrote) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: ${capability.name}${version ? ` ${version}` : ""} holding corrected (${changed.changed.join(", ")})`,
        body: commitBody(`Capability holding corrected through PATCH /api/chronicle/episodes/{ref}/capabilities.\n\nCapability: ${capability.reference}${version ? `\nVersion: ${version}` : ""}\nChanged: ${changed.changed.join(", ")}`, []),
      })
    }
    const closing = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(closing) && wheel.state !== "pending",
      dryRun: input.dryRun === true,
      identity,
      capability: capability.reference,
      manifest: { entry: changed.entry, changed: changed.changed, remaining: changed.held, wrote: changed.wrote },
      wheel,
      landing,
      closing: closing.closing,
      drift: closing.drift,
      owedActions: closing.owedActions,
    }
  })
}

/** The screenwalks an episode holds (`captures/screenwalk-<id>/`), for the door's GET. */
export async function listEpisodeScreenwalks(
  context: EpisodeDoorContext,
  ref: string,
): Promise<{ identity: EpisodeIdentity; screenwalks: EpisodeScreenwalk[] }> {
  const identity = await resolveDoorEpisode(context, ref)
  return { identity, screenwalks: await readEpisodeScreenwalks(identity.dir, { episode: identity.name }) }
}

// ── Register (redeem a receipt) ─────────────────────────────────────────────

export interface RedeemRegistrationInput {
  land?: boolean
  dryRun?: boolean
}

export interface RedeemRegistrationResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  registration: RegistrationOutcome
  landing?: LandEpisodeResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

export async function redeemEpisodeRegistration(
  context: EpisodeDoorContext,
  ref: string,
  input: RedeemRegistrationInput = {},
): Promise<RedeemRegistrationResult> {
  refusePoisonedWheelOrThrow(context.wheelUrl)
  const identity = await resolveDoorEpisode(context, ref)
  if (!hasEpisodeManifest(identity.dir)) {
    throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  const manifest = await readManifestSummary(identity)
  const gitRoot = await gitRootOf(context)
  return withChronicleLock(gitRoot, async () => {
    const registration = await registerAndReceipt(
      context,
      identity,
      {
        title: manifest.title ?? identity.slug ?? identity.name,
        goal: manifest.goal ?? "",
        sourceIssue: findSourceIssue(manifest.references ?? []),
      },
      { dryRun: input.dryRun },
    )
    let landing: LandEpisodeResult | undefined
    if (input.land !== false) {
      landing = await landIdentity(context, identity, { dryRun: input.dryRun }, {
        subject: `ep${identity.number ?? "?"}: registration receipt ${registration.state}`,
        body: commitBody("Receipt redeemed through POST /api/chronicle/episodes/{ref}/register.", manifest.references ?? []),
      })
    }
    const report = await closingFor(context, identity.name)
    return {
      ok: closingIsProven(report),
      dryRun: input.dryRun === true,
      identity,
      registration,
      landing,
      closing: report.closing,
      drift: report.drift,
      owedActions: report.owedActions,
    }
  })
}

function refusePoisonedWheelOrThrow(wheelUrl: string): void {
  try {
    refusePoisonedWheel(wheelUrl)
  } catch (error) {
    throw new EpisodeServiceError("wheel_refused", error instanceof Error ? error.message : String(error))
  }
}

// ── Mint ────────────────────────────────────────────────────────────────────

export interface MintEpisodeInput {
  title: string
  goal: string
  references: string[]
  number?: number
  date?: string
  status?: string
  /** `community` (the default: people signed in) or `public` (everyone). */
  audience?: string
  lineage?: LineageEdgeRequest[]
  /**
   * Which branch of the rule holds and why (`CHAPTER_OR_EPISODE_RULE`). It writes
   * the lineage edge the branch calls for and stays in `episode.yaml` as
   * `opened_as`. Without it the mint goes on as before, and its result still
   * shows the rule and the nearest episodes.
   */
  openedAs?: { branch: string; of?: string | number; reason: string }
  inquiry?: { artefact: string; issue?: string }
  /**
   * A review the episode is born from. Title, goal and references default from
   * it; after registration it enters the episode as `POST …/reviews` would.
   */
  review?: string
  reviewRelation?: string
  /** The app's ceremony opener for that review (see AttachReviewInput.hold). */
  hold?: AttachReviewInput["hold"]
  /** false: no ceremony for that review (see AttachReviewInput.ceremony). */
  ceremony?: boolean
  register?: boolean
  land?: boolean
  dryRun?: boolean
}

export interface MintEpisodeResult {
  ok: boolean
  dryRun: boolean
  identity: EpisodeIdentity
  number: { source: "explicit" | "allocated"; observed: string }
  manifest: string
  /** Who reads the new episode: the value in `episode.yaml`, and what it means. */
  audience: NewEpisodeAudience
  readBy: string
  files: string[]
  lineage: LineageEdgeReport[]
  inquiry: WeaveInquiryReport | null
  /** Present when the episode was born from a review. Always null on a dry run: nothing is attached. */
  review: ReviewReport | null
  /** Dry run with a review only: the review that was read and what the live call would attach. */
  wouldAttachReview?: ReviewAttachPreview
  /** The fields the review supplied because the caller left them empty. */
  fromReview: string[]
  /** The rule, the episodes nearest this goal, and what the caller answered (null when it gave no answer). */
  chapterOrEpisode: { rule: readonly EpisodeBranchRule[]; nearest: NearEpisode[]; answer: EpisodeBranchAnswer | null }
  registration: RegistrationOutcome
  landing: LandPathsResult | null
  integration: IntegrationResult
  closing: ClosingReport["closing"]
  drift: string[]
  owedActions: string[]
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

function validateMintInput(input: MintEpisodeInput): {
  title: string
  slug: string
  goal: string
  references: string[]
  status: string
  audience: NewEpisodeAudience
  date?: string
  number?: number
  lineage: LineageEdgeRequest[]
  openedAs?: EpisodeBranchAnswer
  keepReason?: boolean
} {
  const title = typeof input.title === "string" ? input.title.trim() : ""
  const goal = typeof input.goal === "string" ? input.goal.trim() : ""
  const references = Array.isArray(input.references)
    ? input.references.map((reference) => (typeof reference === "string" ? reference.trim() : "")).filter(Boolean)
    : []
  if (!title || !goal || references.length === 0) {
    throw new EpisodeServiceError("identity_required", "title, goal, and at least one reference are required")
  }
  const slug = normalizeSlug(title)
  if (!slug) throw new EpisodeServiceError("identity_required", `title '${title}' yields an empty slug`)
  const status = typeof input.status === "string" && input.status.trim() ? input.status.trim() : "vessel"
  const audience = parseNewEpisodeAudience(input.audience)
  if (input.date !== undefined && (typeof input.date !== "string" || !DATE.test(input.date))) {
    throw new EpisodeServiceError("invalid_date", "date must be YYYY-MM-DD")
  }
  let number: number | undefined
  if (input.number !== undefined && input.number !== null) {
    if (typeof input.number !== "number" || !Number.isSafeInteger(input.number) || input.number < 1) {
      throw new EpisodeServiceError("invalid_number", "number must be a positive integer")
    }
    number = input.number
  }
  const lineage: LineageEdgeRequest[] = []
  for (const edge of input.lineage ?? []) {
    if (typeof edge?.relation !== "string" || !edge.relation.trim()) {
      throw new EpisodeServiceError("identity_required", "each lineage edge needs field, to, and a non-empty relation")
    }
    lineage.push({
      field: parseLineageField(edge.field),
      to: parseEpisodeRef(edge.to),
      relation: edge.relation.trim(),
      reverse: typeof edge.reverse === "string" && edge.reverse.trim() ? edge.reverse.trim() : undefined,
    })
  }
  if (input.inquiry) parseArtefactName(input.inquiry.artefact)
  const openedAs = parseBranchAnswer(input.openedAs)
  const field = CHAPTER_OR_EPISODE_RULE.find((rule) => rule.branch === openedAs?.branch)?.lineage
  let keepReason = false
  if (openedAs?.of && field) {
    const written = lineage.find((edge) => edge.field === field && edge.to === openedAs.of)
    if (written) keepReason = written.relation !== openedAs.reason
    else lineage.push({ field, to: openedAs.of, relation: openedAs.reason, reverse: undefined })
  }
  return { title, slug, goal, references, status, audience, date: input.date, number, lineage, ...(openedAs ? { openedAs } : {}), ...(keepReason ? { keepReason } : {}) }
}

/** The goal a review-born episode carries when the caller wrote none. Computed, and said to be. */
export function reviewEpisodeGoal(review: PublicReview): string {
  return `Hold the review "${review.title}" in the chronicle and gather a talking circle to discuss what it offers this work.`
}

export async function mintEpisode(context: EpisodeDoorContext, input: MintEpisodeInput): Promise<MintEpisodeResult> {
  let review: PublicReview | undefined
  const fromReview: string[] = []
  if (typeof input.review === "string" && input.review.trim()) {
    let reviewRef
    try {
      reviewRef = requireReviewRef(input.review, context.reviewBaseUrl ?? reviewBaseUrl())
    } catch (error) {
      asDoorError(error)
    }
    parseRelation(input.reviewRelation)
    review = await fetchPublicReview(reviewRef, { fetchImpl: context.fetchImpl }).catch(asDoorError)
    const given = (value: unknown) => typeof value === "string" && value.trim() !== ""
    const references = Array.isArray(input.references) ? input.references.filter(given) : []
    if (!given(input.title)) fromReview.push("title")
    if (!given(input.goal)) fromReview.push("goal")
    if (references.length === 0) fromReview.push("references")
    input = {
      ...input,
      title: given(input.title) ? input.title : review.title,
      goal: given(input.goal) ? input.goal : reviewEpisodeGoal(review),
      references: references.length ? references : [reviewReference(review.id)],
    }
  }
  const vessel = validateMintInput(input)
  const dryRun = input.dryRun === true
  const register = input.register !== false
  if (register) refusePoisonedWheelOrThrow(context.wheelUrl)
  const gitRoot = await gitRootOf(context)

  return withChronicleLock(gitRoot, async () => {
    await requirePreflight(gitRoot)

    // Integrate first so the disk sees what origin has (jgwill/Miadi#501). In a
    // dry run the fetch happens and the tree is left alone.
    const integration = await integrateOrigin(gitRoot, { dryRun })
    if (integration.state === "refused") {
      throw new EpisodeServiceError("chronicle_integration_refused", integration.observed, integration)
    }

    let number: number
    let numberObserved: string
    let source: "explicit" | "allocated"
    if (vessel.number !== undefined) {
      const check = await checkEpisodeNumber(context, vessel.number, { skipFetch: true })
      if (check.taken) {
        throw new EpisodeServiceError("number_taken", check.observed, { existing: check.existing })
      }
      number = vessel.number
      numberObserved = check.observed
      source = "explicit"
    } else {
      const allocation = await previewAllocation(context, { skipFetch: true })
      number = allocation.next
      numberObserved = `allocated ${number}: ${allocation.observed}`
      source = "allocated"
    }

    const date = vessel.date ?? localDateStamp(nowOf(context))
    const name = `${date}-episode-${String(number).padStart(3, "0")}-${vessel.slug}`
    const dir = join(context.chronicleRoot, name)
    const identity: EpisodeIdentity = { number, slug: vessel.slug, date, name, dir, path: name }
    const manifest = buildVesselManifestYaml({ ...vessel, number, date })
    const sourceIssue = findSourceIssue(vessel.references)
    const chapterOrEpisode = {
      rule: CHAPTER_OR_EPISODE_RULE,
      // What an agent looks at, never a condition of the mint.
      nearest: await nearestEpisodes(context.chronicleRoot, { ...vessel, exclude: name }).catch(() => []),
      answer: vessel.openedAs ?? null,
    }
    const rel = relative(gitRoot, dir)

    if (dryRun) {
      const lineage = vessel.lineage.length
        ? await authorEdges(context, { ...identity }, vessel.lineage, { dryRun: true }).catch((error) => {
            // The vessel does not exist yet in a dry run; the manifest check refuses.
            if (error instanceof EpisodeServiceError && error.code === "manifest_missing") return []
            throw error
          })
        : []
      const report = await closingFor(context, name)
      return {
        ok: false,
        dryRun: true,
        identity,
        number: { source, observed: numberObserved },
        manifest,
        audience: vessel.audience,
        readBy: EPISODE_AUDIENCE_READERS[vessel.audience],
        files: [`${rel}/episode.yaml`, ...(register ? [`${rel}/${MW_RECEIPT_BASENAME}`] : [])],
        lineage,
        inquiry: null,
        review: null,
        ...(review
          ? { wouldAttachReview: previewReviewAttach(name, review, { relation: parseRelation(input.reviewRelation), hold: input.hold !== undefined, declined: input.ceremony === false }) }
          : {}),
        fromReview,
        chapterOrEpisode,
        registration: {
          state: register ? "would-register" : "skipped",
          node_id: episodeNodeId(name),
          url: context.wheelUrl,
          receiptWritten: false,
        },
        landing: null,
        integration,
        closing: report.closing,
        drift: report.drift,
        owedActions: report.owedActions,
      }
    }

    // mkdir without recursive: EEXIST is the atomicity primitive between the
    // number check and the write (mkepisode.js uses `wx` for the same reason).
    try {
      await mkdir(dir)
    } catch (error) {
      throw new EpisodeServiceError(
        "number_taken",
        `episode directory appeared between the check and the write: ${dir} (${error instanceof Error ? error.message : String(error)})`,
      )
    }
    const manifestPath = join(dir, "episode.yaml")
    const temporary = join(dir, `.episode.yaml.mint-${process.pid}`)
    await writeFile(temporary, manifest, { encoding: "utf8", flag: "wx" })
    await rename(temporary, manifestPath)

    const lineage = vessel.lineage.length ? await authorEdges(context, identity, vessel.lineage, { dryRun: false }) : []
    const inquiry = input.inquiry ? await weaveInquiry(context, identity, { ...input.inquiry, dryRun: false }) : null

    const registration: RegistrationOutcome = register
      ? await registerAndReceipt(context, identity, { title: vessel.title, goal: vessel.goal, sourceIssue }, { dryRun: false })
      : { state: "skipped", node_id: episodeNodeId(name), url: context.wheelUrl, receiptWritten: false }

    // After registration, so the episode→review edge starts from a node the wheel holds.
    const reviewReport = review
      ? await attachReview(context, identity, review, { relation: input.reviewRelation, hold: input.hold, ceremony: input.ceremony })
      : null

    const files = await vesselPaths(gitRoot, identity)
    for (const edge of lineage) {
      // A reverse edge changed the target's manifest; that file lands in the same commit.
      if (edge.from !== identity.name) {
        const targetPath = `${relative(gitRoot, join(context.chronicleRoot, edge.from))}/episode.yaml`
        if (!files.includes(targetPath)) files.push(targetPath)
      }
    }

    let landing: LandPathsResult | null = null
    if (input.land !== false) {
      landing = await landPaths({
        gitRoot,
        paths: files,
        subject: `ep${number}: ${vessel.title}`,
        body: commitBody("Vessel minted through POST /api/chronicle/episodes.", vessel.references),
        dryRun: false,
      })
    }

    const report = await closingFor(context, name)
    return {
      ok: closingIsProven(report),
      dryRun: false,
      identity,
      number: { source, observed: numberObserved },
      manifest,
      audience: vessel.audience,
      readBy: EPISODE_AUDIENCE_READERS[vessel.audience],
      files,
      lineage,
      inquiry,
      review: reviewReport,
      fromReview,
      chapterOrEpisode,
      registration,
      landing,
      integration,
      closing: report.closing,
      drift: report.drift,
      owedActions: report.owedActions,
    }
  })
}

/** Map library errors to the door's codes; anything unknown passes through. */
export function isDoorError(error: unknown): error is EpisodeServiceError {
  return error instanceof EpisodeServiceError
}

