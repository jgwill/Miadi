/**
 * `inquiry-weave register` — project woven relations into medicine-wheel.
 *
 * Implements rispecs/medicine-wheel-registration.spec.md against the storage
 * contract pinned by medicine-wheel:rispecs/inquiry-weave-registration.spec.md:
 * POST {MW_API_URL}/api/inquiry-weaves with upsert key
 * `inquiry-weave:<episode.path>:<artefact.id>`.
 *
 * Registration moves metadata only. The weave files on disk stay authoritative
 * and are never written here; failure to reach medicine-wheel reports and
 * exits without touching them.
 */

import { isAbsolute, join } from "node:path"
import type { WeaveEnv } from "./env.js"
import type { EpisodeIdentity } from "./episode.js"
import type { ArtefactIdentity } from "./artefact.js"
import { classifyFreshness, type Freshness } from "./sync.js"
import {
  readArtefactWeave,
  readEpisodeWeave,
  WeaveError,
  type InquiryEntry,
  type RelatedIssue,
} from "./weave.js"

/** The record medicine-wheel stores — its spec's WeaveRecord, not ours. */
export interface MedicineWheelWeaveRecord {
  id: string
  weave: 1
  artefact: { id: string; path?: string }
  issue?: string
  issue_url?: string
  /** Issues that follow from `issue` (the actions an inquiry implies). The wheel stores the record as sent. */
  related_issues?: RelatedIssue[]
  episode: { path: string; number?: number }
  last_sync: {
    state: Freshness
    at?: string
    tree_sha256?: string
    file_count?: number
    bytes_total?: number
  }
  source: {
    package: "@miadi/inquiry-weave"
    record_path?: string
    registered_at: string
    updated_at: string
  }
}

export type RegisterTransport = (record: MedicineWheelWeaveRecord) => Promise<void>

export interface RegisterOptions {
  dryRun?: boolean
  now?: () => Date
  /** Injectable transport seam for tests. */
  transport?: RegisterTransport
}

export interface RegisteredWeave {
  id: string
  artefact: string
  episodePath: string
  state: Freshness
  registered: boolean
  diagnostics: string[]
}

export interface RegisterResult {
  mwUrl: string
  dryRun: boolean
  records: MedicineWheelWeaveRecord[]
  registered: RegisteredWeave[]
}

export function weaveRecordId(episodePath: string, artefactId: string): string {
  return `inquiry-weave:${episodePath}:${artefactId}`
}

export function httpTransport(mwUrl: string): RegisterTransport {
  const endpoint = `${mwUrl.replace(/\/+$/, "")}/api/inquiry-weaves`
  return async (record) => {
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(record),
      })
    } catch (error) {
      throw new WeaveError(
        `medicine-wheel unreachable at ${endpoint}: ${(error as Error).message} — weave files remain authoritative, nothing was changed`,
      )
    }
    if (!response.ok) {
      throw new WeaveError(
        `medicine-wheel rejected ${record.id}: HTTP ${response.status} — weave files remain authoritative, nothing was changed`,
      )
    }
  }
}

interface Projection {
  record: MedicineWheelWeaveRecord
  diagnostics: string[]
}

async function projectEntry(
  env: WeaveEnv,
  episodePath: string,
  episodeDir: string,
  episodeNumber: number | undefined,
  entry: InquiryEntry,
  now: () => Date,
): Promise<Projection> {
  const artefactDir = join(env.inquiryRoot, entry.artefact)
  const freshness = await classifyFreshness(artefactDir, episodeDir, entry)
  const stamp = now().toISOString()
  const diagnostics = [...freshness.diagnostics]
  if (!entry.issue) {
    diagnostics.push("no issue woven — relation registered without an issue anchor")
  }
  if (episodeNumber === undefined) {
    diagnostics.push("episode has no parseable number — registered by path only")
  }
  const record: MedicineWheelWeaveRecord = {
    id: weaveRecordId(episodePath, entry.artefact),
    weave: 1,
    artefact: { id: entry.artefact, path: artefactDir },
    episode: { path: episodePath, number: episodeNumber },
    last_sync: {
      state: freshness.state,
      at: entry.last_sync?.at,
      tree_sha256: entry.last_sync?.tree_sha256,
      file_count: entry.last_sync?.file_count,
      bytes_total: entry.last_sync?.bytes_total,
    },
    source: {
      package: "@miadi/inquiry-weave",
      record_path: `${episodePath}/inquiry/weave.yaml`,
      registered_at: stamp,
      updated_at: stamp,
    },
  }
  if (entry.issue) record.issue = entry.issue
  if (entry.issue_url) record.issue_url = entry.issue_url
  if (entry.related_issues?.length) record.related_issues = entry.related_issues
  return { record, diagnostics }
}

async function submit(
  env: WeaveEnv,
  projections: Projection[],
  options: RegisterOptions,
): Promise<RegisterResult> {
  const dryRun = options.dryRun === true
  const transport = options.transport ?? httpTransport(env.mwUrl)
  const registered: RegisteredWeave[] = []
  for (const projection of projections) {
    if (!dryRun) await transport(projection.record)
    registered.push({
      id: projection.record.id,
      artefact: projection.record.artefact.id,
      episodePath: projection.record.episode.path,
      state: projection.record.last_sync.state,
      registered: !dryRun,
      diagnostics: projection.diagnostics,
    })
  }
  return {
    mwUrl: env.mwUrl,
    dryRun,
    records: projections.map((projection) => projection.record),
    registered,
  }
}

export async function registerEpisode(
  env: WeaveEnv,
  episode: EpisodeIdentity,
  options: RegisterOptions = {},
): Promise<RegisterResult> {
  const weave = await readEpisodeWeave(episode.dir)
  if (!weave || weave.inquiries.length === 0) {
    throw new WeaveError(
      `episode ${episode.name} has no woven inquiries yet — run 'relate' or 'promote' first`,
    )
  }
  const now = options.now ?? (() => new Date())
  const projections: Projection[] = []
  for (const entry of weave.inquiries) {
    projections.push(
      await projectEntry(env, weave.episode.path, episode.dir, weave.episode.number, entry, now),
    )
  }
  return submit(env, projections, options)
}

export async function registerArtefact(
  env: WeaveEnv,
  artefact: ArtefactIdentity,
  options: RegisterOptions = {},
): Promise<RegisterResult> {
  const weave = await readArtefactWeave(artefact.dir)
  if (!weave || weave.episodes.length === 0) {
    throw new WeaveError(
      `artefact ${artefact.name} has no related episodes yet — run 'relate' or 'promote' first`,
    )
  }
  const now = options.now ?? (() => new Date())
  const projections: Projection[] = []
  for (const link of weave.episodes) {
    const episodeDir = isAbsolute(link.path) ? link.path : join(env.chronicleRoot, link.path)
    const episodeWeave = await readEpisodeWeave(episodeDir)
    const entry = episodeWeave?.inquiries.find(
      (inquiry) => inquiry.artefact === artefact.name,
    )
    if (!episodeWeave || !entry) {
      throw new WeaveError(
        `episode ${link.path} has no weave entry for ${artefact.name} (one-sided relation) — run 'relate' first`,
      )
    }
    projections.push(
      await projectEntry(
        env,
        episodeWeave.episode.path,
        episodeDir,
        episodeWeave.episode.number,
        entry,
        now,
      ),
    )
  }
  return submit(env, projections, options)
}
