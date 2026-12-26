/**
 * The crossing: a composition folder becomes related to a chronicle episode.
 *
 * The ownership split this package inherits, unchanged:
 *
 *   passages          creates and narrates episodes
 *   inquiry-weave     relates and syncs artefacts to episodes
 *   composition       reads compositions and authors their provenance
 *
 * Every filesystem primitive on the episode side is delegated to inquiry-weave.
 * There is exactly one scaffold algorithm in this repository and it does not
 * live here. The dependency runs one way: composition may import inquiry-weave;
 * inquiry-weave must never import composition.
 */

import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"

import {
  EpisodeResolutionError,
  relate,
  resolveArtefact,
  resolveEnv,
  resolveEpisode,
  scaffoldEpisode,
  type ArtefactIdentity,
  type EpisodeIdentity,
  type RelateResult,
  type WeaveEnv,
  type WeaveEnvOptions,
} from "@miadi/inquiry-weave"
import { Document, isMap, parseDocument } from "yaml"

import { classifyComposition, type CompositionAssessment } from "./classify.js"
import { readComposition, type CompositionSource } from "./manifest.js"
import { projectEpisodeOverlay, suggestedEpisodeNumber, type EpisodeOverlay } from "./project.js"
import {
  resolveCompositionRef,
  resolveStudio,
  type CompositionRef,
  type StudioEnvOptions,
} from "./studio.js"

export class CompositionWeaveError extends Error {}

export interface WeaveCompositionOptions extends WeaveEnvOptions, StudioEnvOptions {
  /**
   * The composition: `aureon/ava002`, a bare slug searched across the shelves, or
   * an absolute path. Resolved through `$MIADI_STUDIO_DIR` unless it is a path.
   */
  compositionDir: string
  /** An existing episode: a number, a directory name, or a path. */
  episode?: string
  /** Create the episode at this number when it does not exist yet. */
  number?: number
  title?: string
  issue?: string
  issueUrl?: string
  /**
   * Relate an `unsafe-or-ambiguous` composition anyway. Refused by default —
   * a composition whose identity cannot be trusted should not silently seed an
   * episode's provenance.
   */
  force?: boolean
  /** Compute everything, write nothing. */
  dryRun?: boolean
  now?: () => Date
  env?: NodeJS.ProcessEnv
}

export interface WeaveCompositionResult {
  composition: CompositionSource
  /** How the composition was addressed, and whether it lives in the studio. */
  compositionRef: CompositionRef
  assessment: CompositionAssessment
  artefact: ArtefactIdentity
  episode: EpisodeIdentity
  /** True when this run created the episode vessel. */
  episodeCreated: boolean
  overlay: EpisodeOverlay
  /** Absent on a dry run — nothing was written, so nothing was related. */
  relation?: RelateResult
  dryRun: boolean
  diagnostics: string[]
}

export async function weaveComposition(
  options: WeaveCompositionOptions,
): Promise<WeaveCompositionResult> {
  const now = options.now ?? (() => new Date())
  const dryRun = options.dryRun ?? false
  const diagnostics: string[] = []

  const env = resolveEnv(options, options.env)
  const studio = resolveStudio(options, options.env)
  const compositionRef = await resolveCompositionRef(
    options.compositionDir,
    options,
    options.env,
  )
  const composition = await readComposition(compositionRef.dir)
  const assessment = classifyComposition(composition)

  if (!compositionRef.inStudio) {
    diagnostics.push(
      `Composition lies outside the studio ${studio.studioRoot} (from ${studio.studioRootSource}); ` +
        "the projection records an absolute path only, which resolves on this host alone.",
    )
  }

  if (assessment.classification === "unsafe-or-ambiguous" && !options.force) {
    throw new CompositionWeaveError(
      `Composition '${composition.slug}' classified unsafe-or-ambiguous; refusing to weave. ` +
        `Reasons: ${assessment.reasons.join(" ")} Pass force to override.`,
    )
  }
  if (assessment.classification === "repairable") {
    diagnostics.push(
      `Composition classified repairable: ${assessment.reasons.join(" ")}`,
    )
  }

  const { episode, created } = await resolveOrCreateEpisode(
    env,
    composition,
    options,
    dryRun,
    diagnostics,
  )

  // resolveArtefact accepts an absolute path, so a composition folder anywhere
  // on disk registers as an artefact without being moved under the inquiry root.
  const artefact = resolveArtefact(env.inquiryRoot, composition.dir)

  const overlay = projectEpisodeOverlay({
    source: composition,
    assessment,
    episodeName: episode.name,
    studioRoot: studio.studioRoot,
    now,
  })

  if (dryRun) {
    return {
      composition,
      compositionRef,
      assessment,
      artefact,
      episode,
      episodeCreated: false,
      overlay,
      dryRun: true,
      diagnostics,
    }
  }

  const relation = await relate({
    artefact,
    episode,
    issue: options.issue,
    issueUrl: options.issueUrl,
    issueSource: options.issue === undefined ? undefined : "flag",
    // `fallbackRepo` left RelateInput in inquiry-weave 0.8.1 (#624) together
    // with the legacy `.hch` seed path it existed for. This weaver never wrote
    // or read a `.hch`, so nothing is lost by dropping it.
    now,
  })
  diagnostics.push(...relation.diagnostics)

  await applyEpisodeOverlay(episode, overlay, diagnostics, env.series)

  return {
    composition,
    compositionRef,
    assessment,
    artefact,
    episode,
    episodeCreated: created,
    overlay,
    relation,
    dryRun: false,
    diagnostics,
  }
}

async function resolveOrCreateEpisode(
  { chronicleRoot, series }: Pick<WeaveEnv, "chronicleRoot" | "series">,
  composition: CompositionSource,
  options: WeaveCompositionOptions,
  dryRun: boolean,
  diagnostics: string[],
): Promise<{ episode: EpisodeIdentity; created: boolean }> {
  if (options.episode !== undefined) {
    return { episode: await resolveEpisode(chronicleRoot, options.episode), created: false }
  }

  if (options.number === undefined) {
    const suggestion = suggestedEpisodeNumber(composition)
    throw new CompositionWeaveError(
      "An episode number is required — a composition slug is evidence, not authorization. " +
        (suggestion === undefined
          ? "This composition suggests no number."
          : `This composition suggests episode ${suggestion}; confirm it explicitly.`),
    )
  }

  try {
    const existing = await resolveEpisode(chronicleRoot, String(options.number))
    diagnostics.push(`Episode ${options.number} already exists; relating to it.`)
    return { episode: existing, created: false }
  } catch (error) {
    if (!(error instanceof EpisodeResolutionError)) throw error
  }

  const slug = deriveEpisodeSlug(composition.slug)
  if (dryRun) {
    const date = new Date().toISOString().slice(0, 10)
    const name = `${date}-episode-${String(options.number).padStart(3, "0")}-${slug}`
    return {
      episode: {
        number: options.number,
        slug,
        date,
        name,
        dir: join(chronicleRoot, name),
        path: name,
      },
      created: false,
    }
  }

  const episode = await scaffoldEpisode(chronicleRoot, {
    slug,
    title: options.title ?? composition.observation.sourceMetadata.title,
    number: options.number,
    series,
  })
  return { episode, created: true }
}

/**
 * `ep250-routing-ep255-ep256` becomes `routing-ep255-ep256`. The number already
 * lives in the episode directory name; repeating it in the slug reads as two
 * different claims about the same episode.
 */
export function deriveEpisodeSlug(compositionSlug: string): string {
  const stripped = compositionSlug.replace(/^(?:ep(?:isode)?[-_ ]*)?0*\d{1,4}[-_]/i, "")
  const slug = (stripped.length > 0 ? stripped : compositionSlug)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug.length > 0 ? slug : "composition"
}

/**
 * Merge composition provenance into episode.yaml without overwriting anything
 * a human wrote. Only the three keys this package owns are ever replaced; every
 * other key is left exactly as found, including ones we would have written.
 *
 * "Exactly as found" includes how it was written: the file is edited as a YAML
 * document, so a quoted `added: '2026-10-31T07:59:41.823Z'`, a comment or a key
 * order survives the weave. Re-serialising a parsed object dropped the quotes,
 * and a YAML 1.1 reader then took those strings for dates (0.3.11).
 */
async function applyEpisodeOverlay(
  episode: EpisodeIdentity,
  overlay: EpisodeOverlay,
  diagnostics: string[],
  series: string,
): Promise<void> {
  const manifestPath = join(episode.dir, "episode.yaml")

  let doc = new Document({})
  let manifestExisted = true
  try {
    const parsed = parseDocument(await readFile(manifestPath, "utf8"))
    if (parsed.errors.length === 0 && isMap(parsed.contents)) {
      doc = parsed
    } else {
      diagnostics.push("episode.yaml is not a mapping; composition provenance appended fresh.")
    }
  } catch {
    manifestExisted = false
    diagnostics.push(
      "episode.yaml not found; the episode's identity was seeded before the composition provenance " +
        "(a manifest carrying only provenance is unreadable by the medicine wheel and /chronicle).",
    )
  }

  // Identity before provenance. Writing source_composition into a folder with
  // no manifest used to produce a file with no episode/title/slug/date at all —
  // which reads as "has a manifest" to every checker while remaining invisible
  // to the wheel and to /chronicle, and blocks `mkepisode --adopt` from ever
  // repairing it. Seed only what is absent; never overwrite what was authored.
  if (!manifestExisted || !doc.has("episode")) {
    const identity: Record<string, unknown> = {
      episode: episode.number,
      title: episode.slug ?? episode.name,
      slug: episode.slug,
      date: episode.date,
      series,
      status: "vessel",
      // Without this line the site shows the episode to everyone (jgwill/Miadi#950).
      ...(manifestExisted ? {} : { audience: "community" }),
    }
    for (const [key, value] of Object.entries(identity)) {
      if (value !== undefined && !doc.has(key)) doc.set(key, value)
    }
  }

  doc.set("source_composition", doc.createNode(overlay.source_composition))
  doc.set("projection", doc.createNode(overlay.projection))
  if (overlay.musical !== undefined) doc.set("composition_musical", doc.createNode(overlay.musical))

  if (overlay.lineage !== undefined && !doc.has("lineage")) {
    doc.set("lineage", doc.createNode(overlay.lineage))
  } else if (overlay.lineage !== undefined) {
    diagnostics.push("episode.yaml already carries lineage; the authored value was kept.")
  }

  await writeFile(manifestPath, doc.toString(), "utf8")
}
