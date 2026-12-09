/**
 * IGGY'S PORTAL, a walk's ASSET MANIFEST (jgwill/Miadi#1240, parent jgwill/Miadi#1239): every medium a screenwalk holds
 * or owes (its video, the registering agent's spoken report, the transcript, the segment map, its Shorts, testimony, a
 * data sheet), each with its `miadi-media:` address when its digest is known, its source and version, the consent it
 * carries, and its custody state. It applies the Episode 590 creative outcome to screenwalk media: an authorised assistant
 * discovers another creator's media, understands its source and version, and reuses it as a new contribution that
 * relates back to it, with consent and attribution kept.
 *
 * Addressing and custody are the media provider's (rispecs/media-provider/, jgwill/Miadi#1218, merged as PR
 * jgwill/Miadi#1220). A media object is the SHA-256 of its bytes, addressed `miadi-media:<digest>`. Custody is held only by
 * a provider: a factory host's disk (`host`), Dropbox or R2. A publication surface (YouTube) is not a custodian. No provider
 * URL and no host path is ever emitted.
 *
 * The custody state is mandatory and one of three:
 *   verified-retrievable  a factory custodian holds bytes whose digest the factory checked, and they are there now;
 *   asserted              someone says a custodian holds them, and the factory has not checked;
 *   missing               no custodian holds them.
 * Only the first may be offered for reuse. Reuse also needs a recorded agreement from every named contributor that
 * covers the use, and no standing takedown or re-cut. A use outside the consent stays discoverable and is refused,
 * with the reasons.
 *
 * The registration stays the single source of what it holds: the video, the transcript, the segment map and the
 * testimonies are rendered from it, never copied. What it does not hold (a spoken report, a Short, a data sheet) is
 * declared in an append-only event log beside it, `captures/screenwalk-<id>/assets.jsonl`, which also keeps every custody,
 * contributor, consent, request and reuse act on any asset of the walk.
 *
 * No asset relates to Episode 257: a declaration or a reuse naming it is refused (the hard rule of
 * rispecs/shorts-registration/SPEC.md §5.2, held for every asset by the mission of jgwill/Miadi#1240). The manifest
 * names the walk, never the episode that keeps it.
 *
 * Pure: no fs, no fetch, no clock. The caller passes `at` and what it found on its host (`HostCheck`).
 */

import type { ActContext, CapacityLabel, PortalActor } from "./screenwalk-portal.js"

export const SCREENWALK_ASSET_FILE = "assets.jsonl"
export const ASSET_EVENT_SCHEMA = "miadi.screenwalk-asset-event/1"
export const ASSET_MANIFEST_SCHEMA = "miadi.screenwalk-asset-manifest/1"

/** A refusal in the manifest's words: `invalid` a bad input, `conflict` an act the asset's state refuses, `not_found` an unknown id. */
export class AssetError extends Error {
  constructor(
    public code: "invalid" | "conflict" | "not_found",
    message: string,
  ) {
    super(message)
    this.name = "AssetError"
  }
}

// ── vocabulary ───────────────────────────────────────────────────────────────────────────────────────────────────

export const ASSET_KINDS = ["video", "spoken-report", "narration", "segment", "transcript", "segment-map", "captions", "data-sheet", "short", "testimony", "review"] as const
export type AssetKind = (typeof ASSET_KINDS)[number]

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  video: "video",
  "spoken-report": "audio report (the registering agent's spoken report)",
  narration: "narration",
  segment: "segment",
  transcript: "transcript",
  "segment-map": "segment map",
  captions: "captions",
  "data-sheet": "data sheet",
  short: "Short",
  testimony: "testimony",
  review: "review",
}

export const CUSTODY_STATES = ["verified-retrievable", "asserted", "missing"] as const
export type CustodyState = (typeof CUSTODY_STATES)[number]
export const CUSTODY_STATE_LABEL: Record<CustodyState, string> = {
  "verified-retrievable": "verified retrievable",
  asserted: "asserted, not yet verified",
  missing: "missing",
}

/** The custodians of rispecs/media-provider/: a factory host's own disk, Dropbox, Cloudflare R2. */
export const CUSTODY_PROVIDERS = ["host", "dropbox", "r2"] as const
export type CustodyProvider = (typeof CUSTODY_PROVIDERS)[number]

/** One custodian's hold on an asset. */
export const HOLD_STATES = ["asserted", "verified", "lost"] as const
export type HoldState = (typeof HOLD_STATES)[number]

/** What a recorded agreement clears (jgwill/Miadi#1240): a Short, listening on the Portal, reuse in episodes, streaming, embedding. */
export const CONSENT_SCOPES = ["short-form", "portal-listening", "episode-reuse", "stream", "embed"] as const
export type ConsentScope = (typeof CONSENT_SCOPES)[number]

/** The audience types of jgwill/Miadi#1243, by code: their labels are configurable there, never here. */
export const AUDIENCE_TYPES = ["A", "B", "C"] as const
export type AudienceType = (typeof AUDIENCE_TYPES)[number]

export const REQUEST_KINDS = ["takedown", "re-cut"] as const
export type RequestKind = (typeof REQUEST_KINDS)[number]
export const REQUEST_OUTCOMES = ["honoured", "declined"] as const
export type RequestOutcome = (typeof REQUEST_OUTCOMES)[number]

/** Publication surfaces an asset can be heard or watched on outside the factory. Not custodians. */
export const PUBLICATION_SURFACES = ["youtube"] as const
export type PublicationSurface = (typeof PUBLICATION_SURFACES)[number]

export const ASSET_EVENTS = [
  "declared",
  "custody-asserted",
  "custody-verified",
  "custody-lost",
  "contributor-named",
  "consent-recorded",
  "consent-withdrawn",
  "requested",
  "request-settled",
  "superseded",
  "reused",
  "noted",
] as const
export type AssetEventKind = (typeof ASSET_EVENTS)[number]

export const ASSET_ACTS = ["assert-custody", "custody-lost", "contributor", "consent", "withdraw-consent", "request", "settle-request", "supersede", "reuse", "note"] as const
export type AssetActName = (typeof ASSET_ACTS)[number]

export interface AssetEvent {
  schema: typeof ASSET_EVENT_SCHEMA
  seq: number
  /** The asset's id in the walk: `video`, `transcript`, `segment-map`, `testimony-<uuid>`, `spoken-report-r<n>`, `a-<n>`. */
  asset: string
  event: AssetEventKind
  at: string
  by: PortalActor
  capacity: CapacityLabel
  data: Record<string, unknown>
}

// ── what the manifest reads from a registration ──────────────────────────────────────────────────────────────────

/** The parts of a registration (schema miadi.screenwalk-registration/2) the manifest renders. */
export interface ManifestRegistration {
  screenwalk: string
  reference?: string
  revision: number
  registered?: { at: string; by: { kind?: string; name: string; id?: string } }
  video?: { url?: string; uploaded_title?: string; duration?: string; published_at?: string; captions?: string } | null
  knowledge?: {
    transcript?: { state?: string; source?: string; file?: string; by?: string; at?: string; parts?: { verification?: string }[] }
    segments?: { start: string; end: string; label?: string; verification?: string; by?: string }[]
  }
  testimonies?: {
    id: string
    at: string
    by: { kind?: string; name: string; id?: string }
    round: number
    kind: "audio" | "video"
    file?: string
    mime: string
    bytes: number
    sha256: string
    seconds?: number
    transcript?: { text: string; by: string; at: string }
  }[]
}

/**
 * What the caller found on its own host, now. `files` is keyed by asset id, for the assets the record places on this host
 * (a testimony's recording, a stored transcript): whether the file is there and its size.
 */
export interface HostCheck {
  host: string
  now: string
  files: Record<string, { present: boolean; bytes?: number }>
}

// ── the manifest's entities ──────────────────────────────────────────────────────────────────────────────────────

export interface AssetSource {
  screenwalk: string
  /** The registration's revision the asset belongs to. */
  revision: number
  start?: string
  end?: string
  at?: string
  /** The asset it was cut or derived from, in this walk (an asset id). */
  parent?: string
  /** Where the asset's existence is recorded: the record's part, a file named in it, a specification's table. */
  cited: string
}

export interface AssetVersion {
  revision: number
  derived_from?: string
  supersedes?: string
  superseded_by?: string
  /** Who or what generated it, and the log of its generation when there is one. */
  generation?: { by?: string; log?: string }
  current: boolean
}

export interface Contributor {
  name: string
  kind?: "person" | "agent"
  seat?: string
  capacity?: string
  agreement: "recorded" | "not-recorded" | "withdrawn"
}

export interface Agreement {
  agreed_by: { name: string; kind?: "person" | "agent" }
  scopes: ConsentScope[]
  audiences: AudienceType[]
  /** Where the agreement itself is recorded: a ceremony turn, a take, a message. */
  evidence: string
  note?: string
  at: string
  recorded_by: PortalActor
}

export interface AssetRequest {
  id: string
  kind: RequestKind
  requested_by: { name: string; kind?: "person" | "agent" }
  reason: string
  at: string
  recorded_by: PortalActor
  state: "requested" | RequestOutcome
  settled?: { note?: string; at: string; by: PortalActor }
}

export interface CustodyHold {
  provider: CustodyProvider
  holder: string
  state: HoldState
  /** Held inside the registration record itself, not as a file of its own. */
  within_record?: boolean
  asserted?: { at: string; by: string; asserted_by?: string }
  verified?: { at: string; by: string; method: "digest at arrival" | "digest check" | "read from the record" }
  lost?: { at: string; by: string; note: string }
  note?: string
}

export interface AssetCustody {
  state: CustodyState
  label: string
  holds: CustodyHold[]
  /** Holds that are not lost. */
  count: number
  /** True when one custodian alone holds it: a cleanup must never drop it. */
  last_custody: boolean
  reason: string
}

export type AssetRetrieval =
  | { via: "factory"; door: string; part?: string; rights: string; ranges?: boolean }
  | { via: "none"; reason: string }

export interface AssetPublication {
  surface: PublicationSurface
  id: string
  /** Derived from the id, never stored. */
  url: string
  read_back?: { state: string; at?: string; by?: string }
}

export interface AssetReuse {
  offered: boolean
  /** The uses every contributor's recorded agreement clears. */
  scopes: ConsentScope[]
  audiences: AudienceType[]
  refused_because: string[]
  reuses: { into: string; use: ConsentScope; audience?: AudienceType; at: string; by: PortalActor; relation: "reuses" }[]
}

export interface ManifestAsset {
  id: string
  kind: AssetKind
  kind_label: string
  label: string
  /** Where its entry comes from: rendered from the record, declared in the asset log, or owed and not there yet. */
  origin: "registration" | "declared" | "expected"
  ref?: string
  address: string | null
  digest: string | null
  /** Who stands behind the digest: computed by the factory, or said by a declarer. */
  digest_state: "verified" | "asserted" | "none"
  bytes?: number
  mime?: string
  seconds?: number
  source: AssetSource
  version: AssetVersion
  contributors: Contributor[]
  consent: { state: "recorded" | "not-recorded"; agreements: Agreement[]; requests: AssetRequest[] }
  /** The verified share of a named person's words it carries, where it carries words. */
  words?: { verification: "verified" | "unverified" | "partly-verified"; verified: number; total: number }
  custody: AssetCustody
  retrieval: AssetRetrieval
  publication?: AssetPublication
  reuse: AssetReuse
  notes: { text: string; at: string; by: PortalActor }[]
  declared?: { at: string; by: PortalActor; capacity: CapacityLabel; asserted_by?: { name: string; kind?: "person" | "agent" } }
  last_seq: number
}

export interface HeldMatter {
  what: string
  where: string
  lifted_by: string
  effect: string
}

export interface AssetManifest {
  schema: typeof ASSET_MANIFEST_SCHEMA
  screenwalk: string
  reference: string
  revision: number
  host: string
  read_at: string
  last_seq: number
  counts: { total: number; by_custody: Record<CustodyState, number>; reuse_offered: number }
  assets: ManifestAsset[]
  held: HeldMatter[]
}

/** What stays held while the manifest is read: named, with where its answer is recorded and who lifts it. */
export const ASSET_HELD: HeldMatter[] = [
  {
    what: "Putting and fetching media through the factory: the media provider and its agent upload door, Dropbox first",
    where: "jgwill/Miadi#1218, specification merged as PR jgwill/Miadi#1220",
    lifted_by: "Iggy's answer on what the Eva Eight delivery needs, then Guillaume",
    effect: "Addresses are referenced and no medium is fetched here. A custody outside this host stays asserted.",
  },
  {
    what: "No relation from any asset to Episode 257",
    where: "rispecs/shorts-registration/SPEC.md §5.2; the mission of jgwill/Miadi#1240",
    lifted_by: "Guillaume",
    effect: "A declaration or a reuse naming Episode 257 is refused. The manifest names the walk, not the episode that keeps it.",
  },
  {
    what: "Who may listen to a spoken report by default, and the audience questions Q1 to Q6",
    where: "jgwill/Miadi#1239, jgwill/Miadi#1243",
    lifted_by: "Guillaume",
    effect: "No audience is cleared by default. Only a recorded agreement clears one.",
  },
]

// ── small checks ─────────────────────────────────────────────────────────────────────────────────────────────────

const text = (v: unknown, max = 4000): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)

function required(v: unknown, what: string, max = 4000): string {
  const t = text(v, max)
  if (!t) throw new AssetError("invalid", `${what} is required.`)
  return t
}

function oneOf<T extends string>(v: unknown, list: readonly T[], what: string): T {
  if (typeof v === "string" && (list as readonly string[]).includes(v)) return v as T
  throw new AssetError("invalid", `${what} is one of: ${list.join(", ")}.`)
}

function listOf<T extends string>(v: unknown, list: readonly T[], what: string): T[] {
  const items = Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v]
  const out: T[] = []
  for (const item of items) {
    const x = oneOf(item, list, what)
    if (!out.includes(x)) out.push(x)
  }
  return out
}

function checkSeq(events: { seq: number }[], expected: number | undefined) {
  if (expected === undefined || expected === null) return
  const last = events.length ? events[events.length - 1].seq : 0
  if (Number(expected) !== last) throw new AssetError("conflict", `The log moved since it was read: its last event is ${last}, not ${expected}. Read it again.`)
}

const nextSeq = (events: { seq: number }[]) => (events.length ? events[events.length - 1].seq + 1 : 1)

function whoOf(v: unknown, fallback: { name: string; kind?: "person" | "agent" }, what: string): { name: string; kind?: "person" | "agent" } {
  if (v === undefined || v === null || v === "") return fallback
  const o = (typeof v === "string" ? { name: v } : v && typeof v === "object" ? v : {}) as Record<string, unknown>
  const name = required(o.name, `${what}.name`, 120)
  return { name, ...(o.kind === "person" || o.kind === "agent" ? { kind: o.kind } : {}) }
}

function requiredWho(v: unknown, what: string): { name: string; kind?: "person" | "agent" } {
  if (v === undefined || v === null || v === "") throw new AssetError("invalid", `${what} is required.`)
  return whoOf(v, { name: "" }, what)
}

/** A SHA-256 digest from `<hex>`, `sha256:<hex>` or `miadi-media:<hex>`; null when none was given. */
export function digestOf(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null
  const m = /^(?:miadi-media:(?:\/\/)?|sha256:)?([0-9a-f]{64})$/i.exec(String(v).trim())
  if (!m) throw new AssetError("invalid", "digest is the SHA-256 of the bytes, 64 hex characters (or miadi-media:<digest>).")
  return m[1].toLowerCase()
}

/** The media address of a digest, in the grammar of rispecs/media-provider/. */
export const mediaAddress = (digest: string) => `miadi-media:${digest}`

/** True when a reference names Episode 257: its address, its number, or its folder. */
export function namesEpisode257(v: unknown): boolean {
  const s = String(v ?? "").trim().toLowerCase()
  if (!s) return false
  return /^257$/.test(s) || /miadi-chronicle:(?:\/\/)?257(?![0-9])/.test(s) || /(^|[^0-9a-z])episode[-_ ]?257(?![0-9])/.test(s) || /(^|[^0-9a-z])ep[-_ ]?257(?![0-9])/.test(s)
}

function refuse257(v: unknown, what: string) {
  if (namesEpisode257(v)) throw new AssetError("conflict", `${what} names Episode 257: no asset relates to Episode 257 (held for Guillaume; rispecs/shorts-registration/SPEC.md §5.2).`)
}

/** The YouTube video id in a watch, short or youtu.be URL; null when there is none. */
export function youtubeIdOf(url: unknown): string | null {
  const s = String(url ?? "").trim()
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(s)
  if (m) return m[1]
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : null
}

function publicationOf(input: unknown): AssetPublication | undefined {
  if (input === undefined || input === null) return undefined
  const p = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const surface = oneOf(p.surface ?? "youtube", PUBLICATION_SURFACES, "publication.surface")
  const id = youtubeIdOf(p.id ?? p.video_id)
  if (!id) throw new AssetError("invalid", "publication.id is the YouTube video id (11 characters).")
  const rb = (p.read_back && typeof p.read_back === "object" ? p.read_back : null) as Record<string, unknown> | null
  const readBack = rb && text(rb.state, 200) ? { state: text(rb.state, 200)!, ...(text(rb.at, 40) ? { at: text(rb.at, 40) } : {}), ...(text(rb.by, 120) ? { by: text(rb.by, 120) } : {}) } : undefined
  return { surface, id, url: youtubeUrl(id, false), ...(readBack ? { read_back: readBack } : {}) }
}

const youtubeUrl = (id: string, short: boolean) => (short ? `https://youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`)

// ── reading the log ──────────────────────────────────────────────────────────────────────────────────────────────

interface Overlay {
  holds: Map<string, CustodyHold & { digest?: string; bytes?: number; mismatch?: string }>
  contributors: Contributor[]
  agreements: Agreement[]
  withdrawn: { name: string; at: string }[]
  requests: AssetRequest[]
  superseded_by?: string
  reuses: AssetReuse["reuses"]
  notes: ManifestAsset["notes"]
  last_seq: number
  digest?: string
  digest_state?: "verified" | "asserted"
}

const holdKey = (provider: string, holder: string) => `${provider}|${holder.toLowerCase()}`

function overlaysOf(events: AssetEvent[]): Map<string, Overlay> {
  const map = new Map<string, Overlay>()
  const of = (id: string) => {
    let o = map.get(id)
    if (!o) {
      o = { holds: new Map(), contributors: [], agreements: [], withdrawn: [], requests: [], reuses: [], notes: [], last_seq: 0 }
      map.set(id, o)
    }
    return o
  }
  for (const e of events) {
    const o = of(e.asset)
    const d = e.data ?? {}
    o.last_seq = e.seq
    const by = e.by.name
    if (e.event === "declared") {
      for (const c of (d.custody as { provider: CustodyProvider; holder: string; note?: string }[]) ?? []) {
        o.holds.set(holdKey(c.provider, c.holder), { provider: c.provider, holder: c.holder, state: "asserted", asserted: { at: e.at, by, ...((d.asserted_by as { name?: string })?.name ? { asserted_by: (d.asserted_by as { name: string }).name } : {}) }, ...(c.note ? { note: c.note } : {}) })
      }
      if (d.digest) {
        o.digest = d.digest as string
        o.digest_state = "asserted"
      }
      for (const c of (d.contributors as Omit<Contributor, "agreement">[]) ?? []) o.contributors.push({ ...c, agreement: "not-recorded" })
    } else if (e.event === "custody-asserted") {
      const key = holdKey(d.provider as string, d.holder as string)
      const prev = o.holds.get(key)
      if (!prev || prev.state !== "verified") {
        o.holds.set(key, { provider: d.provider as CustodyProvider, holder: d.holder as string, state: "asserted", asserted: { at: e.at, by, ...(d.asserted_by ? { asserted_by: d.asserted_by as string } : {}) }, ...(d.note ? { note: d.note as string } : {}) })
      }
      if (d.digest && !o.digest) {
        o.digest = d.digest as string
        o.digest_state = "asserted"
      }
    } else if (e.event === "custody-verified") {
      const key = holdKey(d.provider as string, d.holder as string)
      const prev = o.holds.get(key)
      o.holds.set(key, { ...(prev ?? { provider: d.provider as CustodyProvider, holder: d.holder as string }), state: "verified", verified: { at: e.at, by, method: "digest check" }, digest: d.digest as string, bytes: d.bytes as number, lost: undefined })
      o.digest = d.digest as string
      o.digest_state = "verified"
    } else if (e.event === "custody-lost") {
      const key = holdKey(d.provider as string, d.holder as string)
      const prev = o.holds.get(key)
      o.holds.set(key, { ...(prev ?? { provider: d.provider as CustodyProvider, holder: d.holder as string }), state: "lost", lost: { at: e.at, by, note: d.note as string }, ...(d.found_digest ? { mismatch: d.found_digest as string } : {}) })
    } else if (e.event === "contributor-named") {
      const c = d as unknown as Omit<Contributor, "agreement">
      if (!o.contributors.some((x) => x.name.toLowerCase() === c.name.toLowerCase())) o.contributors.push({ ...c, agreement: "not-recorded" })
    } else if (e.event === "consent-recorded") {
      o.agreements.push({ ...(d as unknown as Omit<Agreement, "at" | "recorded_by">), at: e.at, recorded_by: e.by })
    } else if (e.event === "consent-withdrawn") {
      const name = String((d.agreed_by as { name?: string })?.name ?? "").toLowerCase()
      o.agreements = o.agreements.filter((a) => a.agreed_by.name.toLowerCase() !== name)
      o.withdrawn.push({ name, at: e.at })
    } else if (e.event === "requested") {
      o.requests.push({ id: d.request as string, kind: d.kind as RequestKind, requested_by: d.requested_by as AssetRequest["requested_by"], reason: d.reason as string, at: e.at, recorded_by: e.by, state: "requested" })
    } else if (e.event === "request-settled") {
      const r = o.requests.find((x) => x.id === d.request)
      if (r) {
        r.state = d.outcome as RequestOutcome
        r.settled = { ...(d.note ? { note: d.note as string } : {}), at: e.at, by: e.by }
      }
    } else if (e.event === "superseded") o.superseded_by = d.by as string
    else if (e.event === "reused") o.reuses.push({ into: d.into as string, use: d.use as ConsentScope, ...(d.audience ? { audience: d.audience as AudienceType } : {}), at: e.at, by: e.by, relation: "reuses" })
    else if (e.event === "noted") o.notes.push({ text: d.text as string, at: e.at, by: e.by })
  }
  return map
}

// ── the manifest ─────────────────────────────────────────────────────────────────────────────────────────────────

interface Draft {
  id: string
  kind: AssetKind
  label: string
  origin: ManifestAsset["origin"]
  ref?: string
  digest?: string
  digest_state?: "verified" | "asserted"
  bytes?: number
  mime?: string
  seconds?: number
  source: AssetSource
  version: Omit<AssetVersion, "current" | "superseded_by">
  contributors: Omit<Contributor, "agreement">[]
  words?: ManifestAsset["words"]
  /** Holds the record itself establishes, read against the host now. */
  holds: (CustodyHold & { digest?: string; bytes?: number })[]
  /** Where the factory hands it over when its custody is verified. */
  door?: Extract<AssetRetrieval, { via: "factory" }>
  publication?: AssetPublication
  declared?: ManifestAsset["declared"]
  /** Why it is missing, when the record says. */
  missing_reason?: string
}

const registrationDoor = (screenwalk: string) => `/api/screenwalks/registrations/${encodeURIComponent(screenwalk)}`
const READ_RIGHTS = "whoever may read the walk's registration: a steward, a reviewer, a facilitator of its episode's circle, or its registrant"

function wordsOf(items: { verification?: string }[]): ManifestAsset["words"] | undefined {
  if (!items.length) return undefined
  const verified = items.filter((x) => x.verification === "verified").length
  return { verification: verified === items.length ? "verified" : verified ? "partly-verified" : "unverified", verified, total: items.length }
}

/** The assets the registration itself holds or owes, rendered from it. */
function fromRecord(record: ManifestRegistration, check: HostCheck): Draft[] {
  const walk = record.screenwalk
  const out: Draft[] = []
  const video = record.video
  if (video?.url) {
    const id = youtubeIdOf(video.url)
    out.push({
      id: "video",
      kind: "video",
      label: video.uploaded_title ? `the walk's video (uploaded as « ${video.uploaded_title} »)` : "the walk's video",
      origin: "registration",
      source: { screenwalk: walk, revision: record.revision, cited: "the registration's video" },
      version: { revision: record.revision },
      contributors: [],
      holds: [],
      ...(id ? { publication: { surface: "youtube" as const, id, url: youtubeUrl(id, false), ...(video.published_at ? { read_back: { state: "published", at: video.published_at } } : {}) } } : {}),
    })
  }
  const t = record.knowledge?.transcript
  const parts = t?.parts ?? []
  const tDraft: Draft = {
    id: "transcript",
    kind: "transcript",
    label: t?.source ? `the walk's transcript (${t.source})` : "the walk's transcript",
    origin: "registration",
    source: { screenwalk: walk, revision: record.revision, parent: video?.url ? "video" : undefined, cited: `the registration's transcript, state ${t?.state ?? "absent"}` },
    version: { revision: record.revision, ...(video?.url ? { derived_from: "video" } : {}), ...(t?.by || t?.source ? { generation: { by: t?.by ?? t?.source } } : {}) },
    contributors: [],
    holds: [],
    ...(parts.length ? { words: wordsOf(parts) } : {}),
  }
  if (t?.state === "stored" && t.file) {
    const found = check.files.transcript
    tDraft.holds.push(
      found?.present
        ? { provider: "host", holder: check.host, state: "asserted", asserted: { at: t.at ?? record.registered?.at ?? check.now, by: t.by ?? "the registry", asserted_by: "the registration" }, ...(found.bytes !== undefined ? { bytes: found.bytes } : {}) }
        : { provider: "host", holder: check.host, state: "lost", lost: { at: check.now, by: "the factory", note: `The registration names a stored transcript and its file is not on ${check.host}.` } },
    )
    tDraft.door = { via: "factory", door: registrationDoor(walk), part: "the stored transcript", rights: READ_RIGHTS }
  } else if (t?.state === "stored" && parts.length) {
    tDraft.holds.push({ provider: "host", holder: check.host, state: "verified", within_record: true, verified: { at: check.now, by: "the factory", method: "read from the record" } })
    tDraft.door = { via: "factory", door: registrationDoor(walk), part: "knowledge.transcript", rights: READ_RIGHTS }
  } else {
    tDraft.missing_reason = t?.state === "acquiring" ? "The registration says its transcript is being acquired." : "The registration holds no transcript (state absent)."
  }
  out.push(tDraft)
  const segments = record.knowledge?.segments ?? []
  if (segments.length) {
    const makers = [...new Set(segments.map((s) => s.by).filter((x): x is string => !!x))]
    out.push({
      id: "segment-map",
      kind: "segment-map",
      label: `the walk's segment map (${segments.length} segment${segments.length === 1 ? "" : "s"}, ${segments[0].start}–${segments[segments.length - 1].end})`,
      origin: "registration",
      source: { screenwalk: walk, revision: record.revision, start: segments[0].start, end: segments[segments.length - 1].end, ...(video?.url ? { parent: "video" } : {}), cited: "the registration's knowledge.segments" },
      version: { revision: record.revision, ...(video?.url ? { derived_from: "video" } : {}), ...(makers.length ? { generation: { by: makers.join("; ") } } : {}) },
      contributors: [],
      holds: [{ provider: "host", holder: check.host, state: "verified", within_record: true, verified: { at: check.now, by: "the factory", method: "read from the record" } }],
      door: { via: "factory", door: registrationDoor(walk), part: "knowledge.segments", rights: READ_RIGHTS },
      words: wordsOf(segments),
    })
  }
  for (const m of record.testimonies ?? []) {
    const id = `testimony-${m.id}`
    const found = check.files[id]
    const hold: Draft["holds"][number] = !m.file
      ? { provider: "host", holder: check.host, state: "lost", lost: { at: check.now, by: "the factory", note: "The registration names no file for this recording." } }
      : !found?.present
        ? { provider: "host", holder: check.host, state: "lost", lost: { at: check.now, by: "the factory", note: `Its file is not on ${check.host}.` } }
        : found.bytes !== undefined && found.bytes !== m.bytes
          ? { provider: "host", holder: check.host, state: "lost", lost: { at: check.now, by: "the factory", note: `Its file on ${check.host} is ${found.bytes} bytes, not the ${m.bytes} the registration recorded: not the same recording.` } }
          : { provider: "host", holder: check.host, state: "verified", verified: { at: m.at, by: "the factory", method: "digest at arrival" }, digest: m.sha256, bytes: m.bytes }
    out.push({
      id,
      kind: "testimony",
      label: `${m.kind} testimony by ${m.by.name}, round ${m.round}`,
      origin: "registration",
      digest: m.sha256,
      digest_state: "verified",
      bytes: m.bytes,
      mime: m.mime,
      ...(m.seconds !== undefined ? { seconds: m.seconds } : {}),
      source: { screenwalk: walk, revision: record.revision, at: m.at, cited: `the registration's testimonies, round ${m.round}` },
      version: { revision: record.revision },
      contributors: [{ name: m.by.name, ...(m.by.kind === "person" || m.by.kind === "agent" ? { kind: m.by.kind } : {}), seat: "speaker" }],
      holds: [hold],
      door: { via: "factory", door: `${registrationDoor(walk)}/testimony/${encodeURIComponent(m.id)}`, rights: "a steward or a reviewer of the walk", ranges: true },
      ...(m.transcript ? { words: { verification: "unverified" as const, verified: 0, total: 1 } } : {}),
    })
  }
  return out
}

/** The assets declared in the log (`a-<n>`), in the order they were declared. */
function fromLog(events: AssetEvent[], record: ManifestRegistration): Draft[] {
  return events
    .filter((e) => e.event === "declared")
    .map((e) => {
      const d = e.data
      const kind = d.kind as AssetKind
      const publication = d.publication as AssetPublication | undefined
      return {
        id: e.asset,
        kind,
        label: d.label as string,
        origin: "declared" as const,
        ...(d.ref ? { ref: d.ref as string } : {}),
        ...(d.mime ? { mime: d.mime as string } : {}),
        ...(d.bytes ? { bytes: d.bytes as number } : {}),
        ...(d.seconds ? { seconds: d.seconds as number } : {}),
        source: { screenwalk: record.screenwalk, ...(d.source as Omit<AssetSource, "screenwalk">) },
        version: d.version as Draft["version"],
        contributors: [],
        holds: [],
        ...(publication ? { publication: { ...publication, url: youtubeUrl(publication.id, kind === "short") } } : {}),
        declared: { at: e.at, by: e.by, capacity: e.capacity, ...(d.asserted_by ? { asserted_by: d.asserted_by as { name: string } } : {}) },
      }
    })
}

/** The uses an asset may be offered for, and why it is not offered when it is not. */
function reuseOf(a: Omit<ManifestAsset, "reuse">, o: Overlay | undefined): AssetReuse {
  const because: string[] = []
  if (a.custody.state !== "verified-retrievable") because.push(`Its custody is ${a.custody.label}: only verified retrievable media may be offered for reuse.`)
  if (a.version.superseded_by) because.push(`It is superseded by ${a.version.superseded_by}.`)
  if (a.origin === "expected") because.push("It does not exist yet.")
  const agreements = a.consent.agreements
  if (!a.contributors.length) because.push("No contributor is named: reuse needs every contributor's recorded agreement.")
  const without = a.contributors.filter((c) => c.agreement !== "recorded").map((c) => c.name)
  if (without.length) because.push(`No agreement is recorded for ${without.join(", ")}.`)
  if (!agreements.length) because.push("No consent is recorded for it.")
  for (const r of a.consent.requests) {
    if (r.state === "requested") because.push(`A ${r.kind} is requested (${r.id}, by ${r.requested_by.name}).`)
    else if (r.state === "honoured") because.push(r.kind === "takedown" ? `It is taken down (${r.id}).` : `A re-cut was honoured (${r.id}): the new cut replaces it.`)
  }
  // What every contributor cleared: the intersection of each person's agreements.
  const people = a.contributors.length ? a.contributors.map((c) => c.name.toLowerCase()) : [...new Set(agreements.map((g) => g.agreed_by.name.toLowerCase()))]
  const perPerson = people.map((p) => {
    const mine = agreements.filter((g) => g.agreed_by.name.toLowerCase() === p)
    return { scopes: new Set(mine.flatMap((g) => g.scopes)), audiences: new Set(mine.flatMap((g) => g.audiences)) }
  })
  const scopes = perPerson.length ? CONSENT_SCOPES.filter((s) => perPerson.every((x) => x.scopes.has(s))) : []
  const audiences = perPerson.length ? AUDIENCE_TYPES.filter((t) => perPerson.every((x) => x.audiences.has(t))) : []
  if (agreements.length && !scopes.length) because.push("The recorded agreements clear no use that every contributor shares.")
  return { offered: because.length === 0, scopes: because.length ? [] : scopes, audiences: because.length ? [] : audiences, refused_because: because, reuses: o?.reuses ?? [] }
}

type Hold = CustodyHold & { digest?: string; bytes?: number; mismatch?: string }

const publicHold = ({ digest: _d, bytes: _b, mismatch: _m, ...h }: Hold): CustodyHold => h

function custodyOf(holds: Hold[], missingReason?: string): AssetCustody {
  const live = holds.filter((h) => h.state !== "lost")
  const verified = holds.find((h) => h.state === "verified")
  const state: CustodyState = verified ? "verified-retrievable" : holds.some((h) => h.state === "asserted") ? "asserted" : "missing"
  const reason =
    state === "verified-retrievable"
      ? verified!.within_record
        ? "Held inside the registration record, which the factory read for this manifest."
        : `The factory checked the digest of the bytes ${verified!.holder} holds, and they are there now.`
      : state === "asserted"
        ? "A custodian is named and the factory has not checked its bytes."
        : holds.length
          ? holds.map((h) => h.lost?.note).filter(Boolean).join(" ") || "Every custodian named has lost it."
          : (missingReason ?? "No custodian holds it: the factory cannot hand it over.")
  return { state, label: CUSTODY_STATE_LABEL[state], holds: holds.map(publicHold), count: live.length, last_custody: live.length === 1, reason }
}

/**
 * The holds of one asset. What the host shows now (the record's holds, read against the files) outranks an older act:
 * a file gone is lost whatever was verified before. A digest check applies to a file of the record only while its size
 * is still the size checked, and a digest check that found other bytes makes the hold lost.
 */
function holdsOf(draft: Draft, o: Overlay | undefined): { holds: Hold[]; digest: string | null; digest_state: "verified" | "asserted" | "none" } {
  const holds = new Map<string, Hold>()
  for (const h of draft.holds) holds.set(holdKey(h.provider, h.holder), h)
  let digest: string | null = draft.digest ?? null
  let digestState: "verified" | "asserted" | "none" = draft.digest ? (draft.digest_state ?? "verified") : "none"
  let overlayDigestUsable = true
  for (const [key, h] of o?.holds ?? []) {
    const now = holds.get(key)
    if (!now) {
      holds.set(key, h)
      continue
    }
    // A digest check that found other bytes outranks a size that still matches.
    if (h.state === "lost" && h.mismatch && now.state !== "lost") {
      holds.set(key, { ...now, state: "lost", lost: h.lost, verified: undefined })
      continue
    }
    if (now.state === "lost" || h.state !== "verified") continue
    if (now.state === "verified") holds.set(key, { ...now, verified: h.verified })
    else if (now.bytes !== undefined && h.bytes === now.bytes) holds.set(key, { ...now, state: "verified", verified: h.verified, digest: h.digest })
    else {
      overlayDigestUsable = false
      holds.set(key, { ...now, note: `Its file changed since the factory checked it (${h.bytes ?? "?"} bytes then, ${now.bytes ?? "?"} now): check it again.` })
    }
  }
  if (!digest && o?.digest && overlayDigestUsable) {
    digest = o.digest
    digestState = o.digest_state ?? "asserted"
  }
  return { holds: [...holds.values()], digest, digest_state: digest ? digestState : "none" }
}

function finish(draft: Draft, o: Overlay | undefined, record: ManifestRegistration): ManifestAsset {
  const { holds, digest, digest_state } = holdsOf(draft, o)
  const contributors = [...draft.contributors.map((c) => ({ ...c })), ...(o?.contributors ?? []).filter((c) => !draft.contributors.some((x) => x.name.toLowerCase() === c.name.toLowerCase()))]
  const agreements = o?.agreements ?? []
  const withdrawn = new Set((o?.withdrawn ?? []).map((w) => w.name))
  const withAgreement: Contributor[] = contributors.map(({ agreement: _a, ...c }: Omit<Contributor, "agreement"> & { agreement?: Contributor["agreement"] }) => ({
    ...c,
    agreement: agreements.some((g) => g.agreed_by.name.toLowerCase() === c.name.toLowerCase()) ? "recorded" : withdrawn.has(c.name.toLowerCase()) ? "withdrawn" : "not-recorded",
  }))
  const custody = custodyOf(holds, draft.missing_reason)
  const superseded_by = o?.superseded_by
  // A spoken report speaks for one revision: once the registration moves on, it is kept and no longer current.
  const current = !superseded_by && (draft.kind !== "spoken-report" || draft.version.revision === record.revision)
  const retrieval: AssetRetrieval =
    custody.state === "verified-retrievable" && draft.door
      ? draft.door
      : {
          via: "none",
          reason:
            custody.state === "verified-retrievable"
              ? "The factory has no door for it yet."
              : `Its custody is ${custody.label}: the factory hands over only what it holds and has checked. Putting and fetching media waits for the media provider (jgwill/Miadi#1218).`,
        }
  const base: Omit<ManifestAsset, "reuse"> = {
    id: draft.id,
    kind: draft.kind,
    kind_label: ASSET_KIND_LABEL[draft.kind],
    label: draft.label,
    origin: draft.origin,
    ...(draft.ref ? { ref: draft.ref } : {}),
    address: digest ? mediaAddress(digest) : null,
    digest,
    digest_state,
    ...(draft.bytes !== undefined ? { bytes: draft.bytes } : {}),
    ...(draft.mime ? { mime: draft.mime } : {}),
    ...(draft.seconds !== undefined ? { seconds: draft.seconds } : {}),
    source: Object.fromEntries(Object.entries(draft.source).filter(([, v]) => v !== undefined)) as unknown as AssetSource,
    version: { ...draft.version, ...(superseded_by ? { superseded_by } : {}), current },
    contributors: withAgreement,
    consent: { state: agreements.length ? "recorded" : "not-recorded", agreements, requests: o?.requests ?? [] },
    ...(draft.words ? { words: draft.words } : {}),
    custody,
    retrieval,
    ...(draft.publication ? { publication: draft.publication } : {}),
    notes: o?.notes ?? [],
    ...(draft.declared ? { declared: draft.declared } : {}),
    last_seq: o?.last_seq ?? 0,
  }
  return { ...base, reuse: reuseOf(base, o) }
}

/**
 * A walk's asset manifest: what the record holds, what the log declares, and the spoken report the current revision
 * owes when none is declared for it (one per revision, jgwill/Miadi#1239). Every asset carries its custody state.
 */
export function assetManifest(record: ManifestRegistration, events: AssetEvent[], check: HostCheck): AssetManifest {
  const overlays = overlaysOf(events)
  const drafts = [...fromRecord(record, check), ...fromLog(events, record)]
  const reportFor = (rev: number) => drafts.some((d) => d.kind === "spoken-report" && d.version.revision === rev && !overlays.get(d.id)?.superseded_by)
  if (!reportFor(record.revision)) {
    drafts.push({
      id: `spoken-report-r${record.revision}`,
      kind: "spoken-report",
      label: `the registering agent's spoken report on revision ${record.revision} (about 45 seconds)`,
      origin: "expected",
      source: { screenwalk: record.screenwalk, revision: record.revision, cited: "jgwill/Miadi#1239: one spoken report per registration revision" },
      version: { revision: record.revision },
      contributors: record.registered?.by?.name ? [{ name: record.registered.by.name, seat: "registering agent" }] : [],
      holds: [],
      missing_reason: `No spoken report on revision ${record.revision} has been put. It arrives through the media provider's agent upload door (jgwill/Miadi#1220), which is held.`,
    })
  }
  const assets = drafts.map((d) => finish(d, overlays.get(d.id), record))
  const by_custody = Object.fromEntries(CUSTODY_STATES.map((s) => [s, assets.filter((a) => a.custody.state === s).length])) as Record<CustodyState, number>
  return {
    schema: ASSET_MANIFEST_SCHEMA,
    screenwalk: record.screenwalk,
    reference: record.reference ?? `miadi-screenwalk:${record.screenwalk}`,
    revision: record.revision,
    host: check.host,
    read_at: check.now,
    last_seq: events.length ? events[events.length - 1].seq : 0,
    counts: { total: assets.length, by_custody, reuse_offered: assets.filter((a) => a.reuse.offered).length },
    assets,
    held: ASSET_HELD,
  }
}

/** One asset of a manifest, with its events (its history, append-only). */
export function assetOf(manifest: AssetManifest, events: AssetEvent[], id: string): (ManifestAsset & { history: AssetEvent[] }) | null {
  const a = manifest.assets.find((x) => x.id === id)
  return a ? { ...a, history: events.filter((e) => e.asset === id) } : null
}

// ── declaring an asset the record does not hold ──────────────────────────────────────────────────────────────────

export interface AssetDeclaration {
  kind?: unknown
  label?: unknown
  ref?: unknown
  digest?: unknown
  bytes?: unknown
  mime?: unknown
  seconds?: unknown
  source?: unknown
  version?: unknown
  publication?: unknown
  custody?: unknown
  contributors?: unknown
  asserted_by?: unknown
}

function custodyListOf(v: unknown): { provider: CustodyProvider; holder: string; note?: string }[] {
  const items = Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]
  return items.map((c, i) => {
    const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>
    const note = text(o.note, 1000)
    if (o.url || o.path || o.link) throw new AssetError("invalid", `custody[${i}] names a custodian, never a URL or a path: give provider and holder.`)
    return { provider: oneOf(o.provider, CUSTODY_PROVIDERS, `custody[${i}].provider`), holder: required(o.holder, `custody[${i}].holder (who or where holds it: a host, a person's Dropbox)`, 200), ...(note ? { note } : {}) }
  })
}

function contributorOf(v: unknown, what: string): Omit<Contributor, "agreement"> {
  const o = (typeof v === "string" ? { name: v } : v && typeof v === "object" ? v : {}) as Record<string, unknown>
  const seat = text(o.seat, 200)
  const capacity = text(o.capacity, 200)
  return { name: required(o.name, `${what}.name`, 120), ...(o.kind === "person" || o.kind === "agent" ? { kind: o.kind } : {}), ...(seat ? { seat } : {}), ...(capacity ? { capacity } : {}) }
}

/**
 * Declare an asset the registration does not hold: a spoken report, a Short, a data sheet, a narration. Its kind, a
 * label and a citation of where its existence is recorded are required. A custody given here is asserted, never
 * verified: the factory verifies only what it holds. Returns the event to append; its id is `a-<n>` in the walk.
 */
export function declareAsset(events: AssetEvent[], record: ManifestRegistration, input: AssetDeclaration, ctx: ActContext, existing?: AssetManifest): AssetEvent {
  checkSeq(events, ctx.expected_seq)
  const kind = oneOf(input.kind, ASSET_KINDS, "kind")
  if (kind === "video" || kind === "segment-map" || kind === "testimony") {
    throw new AssetError("invalid", `A walk's ${ASSET_KIND_LABEL[kind]} is rendered from its registration, never declared: amend the registration, or record a testimony through its door.`)
  }
  const label = required(input.label, "label", 300)
  const src = (input.source && typeof input.source === "object" ? input.source : {}) as Record<string, unknown>
  const ver = (input.version && typeof input.version === "object" ? input.version : {}) as Record<string, unknown>
  const revision = src.revision === undefined || src.revision === null || src.revision === "" ? record.revision : Number(src.revision)
  if (!Number.isInteger(revision) || revision < 1 || revision > record.revision) throw new AssetError("invalid", `source.revision is a revision of this registration, 1 to ${record.revision}.`)
  const ref = text(input.ref, 200)
  const digest = digestOf(input.digest)
  const parent = text(src.parent, 120)
  const derived = text(ver.derived_from, 200)
  const supersedes = text(ver.supersedes, 120)
  const log = text(ver.generation_log, 400)
  const genBy = text(ver.generated_by, 200)
  for (const [v, what] of [[ref, "ref"], [parent, "source.parent"], [derived, "version.derived_from"], [supersedes, "version.supersedes"]] as const) refuse257(v, what)
  const source: Omit<AssetSource, "screenwalk"> = {
    revision,
    ...(text(src.start, 20) ? { start: text(src.start, 20) } : {}),
    ...(text(src.end, 20) ? { end: text(src.end, 20) } : {}),
    ...(text(src.at, 40) ? { at: text(src.at, 40) } : {}),
    ...(parent ? { parent } : {}),
    cited: required(src.cited, "source.cited (where this asset's existence is recorded)", 1000),
  }
  const version: Draft["version"] = { revision, ...(derived ? { derived_from: derived } : {}), ...(supersedes ? { supersedes } : {}), ...(log || genBy ? { generation: { ...(genBy ? { by: genBy } : {}), ...(log ? { log } : {}) } } : {}) }
  const publication = publicationOf(input.publication)
  if (kind === "short" && !publication && !ref) throw new AssetError("invalid", "A Short is declared with its publication (the YouTube video id) or its ref (miadi-short:<videoId>).")
  const shortRef = kind === "short" && publication ? `miadi-short:${publication.id}` : undefined
  if (ref && shortRef && ref !== shortRef) throw new AssetError("invalid", `A Short's ref is miadi-short:<its video id>: ${shortRef}, not ${ref}.`)
  const theRef = ref ?? shortRef
  // One entry per thing: the same ref, digest or publication is never declared twice.
  if (existing) {
    for (const a of existing.assets) {
      if (a.version.superseded_by) continue
      if (theRef && a.ref === theRef) throw new AssetError("conflict", `${theRef} is already in this walk's manifest as ${a.id}.`)
      if (digest && a.digest === digest) throw new AssetError("conflict", `${mediaAddress(digest)} is already in this walk's manifest as ${a.id}.`)
      if (publication && a.publication?.id === publication.id && a.kind === kind) throw new AssetError("conflict", `The ${publication.surface} video ${publication.id} is already in this walk's manifest as ${a.id}.`)
      if (kind === "spoken-report" && a.kind === "spoken-report" && a.origin === "declared" && a.version.revision === revision && !supersedes)
        throw new AssetError("conflict", `Revision ${revision} already has its spoken report, ${a.id}: a new one supersedes it (version.supersedes).`)
    }
    for (const [v, what] of [[parent, "source.parent"], [supersedes, "version.supersedes"]] as const) {
      if (v && !existing.assets.some((a) => a.id === v)) throw new AssetError("invalid", `${what} names ${v}, which is not an asset of this walk.`)
    }
  }
  const contributors = (Array.isArray(input.contributors) ? input.contributors : input.contributors ? [input.contributors] : []).map((c, i) => contributorOf(c, `contributors[${i}]`))
  const custody = custodyListOf(input.custody)
  const assertedBy = input.asserted_by === undefined ? undefined : whoOf(input.asserted_by, { name: ctx.by.name, kind: ctx.by.kind }, "asserted_by")
  const bytes = Number(input.bytes)
  const seconds = Number(input.seconds)
  const mime = text(input.mime, 100)
  const n = events.filter((e) => e.event === "declared").length + 1
  return {
    schema: ASSET_EVENT_SCHEMA,
    seq: nextSeq(events),
    asset: `a-${n}`,
    event: "declared",
    at: ctx.at,
    by: ctx.by,
    capacity: ctx.capacity,
    data: {
      kind,
      label,
      ...(theRef ? { ref: theRef } : {}),
      ...(digest ? { digest } : {}),
      ...(Number.isFinite(bytes) && bytes > 0 ? { bytes: Math.round(bytes) } : {}),
      ...(Number.isFinite(seconds) && seconds > 0 ? { seconds: Math.round(seconds) } : {}),
      ...(mime ? { mime } : {}),
      source,
      version,
      ...(publication ? { publication: { surface: publication.surface, id: publication.id, ...(publication.read_back ? { read_back: publication.read_back } : {}) } } : {}),
      ...(custody.length ? { custody } : {}),
      ...(contributors.length ? { contributors } : {}),
      ...(assertedBy ? { asserted_by: assertedBy } : {}),
    },
  }
}

// ── acts on an asset ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * One act on an asset of the manifest, checked against its state. Returns the event to append. Verifying a custody is
 * not here: the factory checks the bytes itself (`custodyChecked`).
 */
export function assetAct(events: AssetEvent[], manifest: AssetManifest, id: string, input: Record<string, unknown>, ctx: ActContext): AssetEvent {
  checkSeq(events, ctx.expected_seq)
  const asset = manifest.assets.find((a) => a.id === id)
  if (!asset) throw new AssetError("not_found", `No asset ${id} in this walk's manifest.`)
  const act = oneOf(input.act, ASSET_ACTS, "act")
  const base = { schema: ASSET_EVENT_SCHEMA, seq: nextSeq(events), asset: id, at: ctx.at, by: ctx.by, capacity: ctx.capacity } as const
  if (act === "note") return { ...base, event: "noted", data: { text: required(input.text, "text", 4000) } }
  if (asset.origin === "expected" && act !== "contributor") {
    throw new AssetError("conflict", `${id} is owed and does not exist yet: declare it first (kind ${asset.kind}, source.revision ${asset.version.revision}).`)
  }
  if (act === "assert-custody") {
    const [c] = custodyListOf([input])
    const digest = digestOf(input.digest)
    if (digest && asset.digest && digest !== asset.digest) throw new AssetError("conflict", `${id} is ${mediaAddress(asset.digest)}: a custodian of other bytes holds another media object.`)
    const by = input.asserted_by === undefined ? undefined : whoOf(input.asserted_by, { name: ctx.by.name }, "asserted_by").name
    return { ...base, event: "custody-asserted", data: { ...c, ...(digest ? { digest } : {}), ...(by ? { asserted_by: by } : {}) } }
  }
  if (act === "custody-lost") {
    const [c] = custodyListOf([{ provider: input.provider, holder: input.holder }])
    if (!asset.custody.holds.some((h) => h.provider === c.provider && h.holder.toLowerCase() === c.holder.toLowerCase())) {
      throw new AssetError("not_found", `${id} has no custody by ${c.provider} ${c.holder}.`)
    }
    return { ...base, event: "custody-lost", data: { ...c, note: required(input.note, "note (what shows it is lost)", 1000) } }
  }
  if (act === "contributor") return { ...base, event: "contributor-named", data: contributorOf(input.contributor ?? input, "contributor") }
  if (act === "consent") {
    const scopes = listOf(input.scopes, CONSENT_SCOPES, "scopes")
    if (!scopes.length) throw new AssetError("invalid", `scopes names at least one use: ${CONSENT_SCOPES.join(", ")}.`)
    const note = text(input.note, 1000)
    return {
      ...base,
      event: "consent-recorded",
      data: {
        agreed_by: requiredWho(input.agreed_by, "agreed_by (the person whose agreement it is)"),
        scopes,
        audiences: listOf(input.audiences, AUDIENCE_TYPES, "audiences"),
        evidence: required(input.evidence, "evidence (where the agreement itself is recorded)", 600),
        ...(note ? { note } : {}),
      },
    }
  }
  if (act === "withdraw-consent") {
    const who = requiredWho(input.agreed_by, "agreed_by")
    if (!asset.consent.agreements.some((g) => g.agreed_by.name.toLowerCase() === who.name.toLowerCase())) throw new AssetError("not_found", `No agreement by ${who.name} is recorded on ${id}.`)
    return { ...base, event: "consent-withdrawn", data: { agreed_by: who, reason: required(input.reason, "reason", 1000) } }
  }
  if (act === "request") {
    const kind = oneOf(input.kind, REQUEST_KINDS, "kind")
    const n = asset.consent.requests.length + 1
    return { ...base, event: "requested", data: { request: `r-${n}`, kind, requested_by: whoOf(input.requested_by, { name: ctx.by.name, kind: ctx.by.kind }, "requested_by"), reason: required(input.reason, "reason", 2000) } }
  }
  if (act === "settle-request") {
    const r = asset.consent.requests.find((x) => x.id === input.request)
    if (!r) throw new AssetError("not_found", `No request ${String(input.request ?? "")} on ${id}.`)
    if (r.state !== "requested") throw new AssetError("conflict", `${r.id} is already ${r.state}.`)
    const outcome = oneOf(input.outcome, REQUEST_OUTCOMES, "outcome")
    const note = outcome === "declined" ? required(input.note, "note (why it is declined)", 2000) : text(input.note, 2000)
    return { ...base, event: "request-settled", data: { request: r.id, outcome, ...(note ? { note } : {}) } }
  }
  if (act === "supersede") {
    const by = required(input.by, "by (the asset that replaces it)", 120)
    if (by === id || !manifest.assets.some((a) => a.id === by && a.origin !== "expected")) throw new AssetError("invalid", `by names another asset of this walk; ${by} is not one.`)
    if (asset.version.superseded_by) throw new AssetError("conflict", `${id} is already superseded by ${asset.version.superseded_by}.`)
    return { ...base, event: "superseded", data: { by } }
  }
  // reuse: a new contribution relates back to the asset; refused, with the reasons, outside what the asset may offer.
  const use = oneOf(input.use, CONSENT_SCOPES, "use")
  const into = required(input.into, "into (the address of the new contribution that reuses it)", 400)
  refuse257(into, "into")
  const audience = input.audience === undefined || input.audience === null || input.audience === "" ? undefined : oneOf(input.audience, AUDIENCE_TYPES, "audience")
  const because = [...asset.reuse.refused_because]
  if (asset.reuse.offered && !asset.reuse.scopes.includes(use)) because.push(`The recorded consent does not cover ${use}: it clears ${asset.reuse.scopes.join(", ") || "no use"}.`)
  if (asset.reuse.offered && audience && !asset.reuse.audiences.includes(audience)) because.push(`Audience ${audience} is not cleared: ${asset.reuse.audiences.join(", ") || "none is"}.`)
  if (because.length) throw new AssetError("conflict", `${id} is discoverable and not reusable for ${use}: ${because.join(" ")}`)
  const note = text(input.note, 1000)
  return { ...base, event: "reused", data: { relation: "reuses", into, use, ...(audience ? { audience } : {}), screenwalk: manifest.screenwalk, revision: manifest.revision, ...(asset.address ? { address: asset.address } : {}), ...(note ? { note } : {}) } }
}

/** What the factory found when it read an asset's bytes on its own host. */
export interface CustodyCheck {
  provider: "host"
  holder: string
  found: boolean
  sha256?: string
  bytes?: number
}

/**
 * The event a custody check makes: verified when the bytes are there and their digest is the asset's (or the asset had
 * none yet, so the factory's digest becomes its identity), lost when they are gone or are other bytes.
 */
export function custodyChecked(events: AssetEvent[], manifest: AssetManifest, id: string, result: CustodyCheck, ctx: ActContext): AssetEvent {
  const asset = manifest.assets.find((a) => a.id === id)
  if (!asset) throw new AssetError("not_found", `No asset ${id} in this walk's manifest.`)
  const base = { schema: ASSET_EVENT_SCHEMA, seq: nextSeq(events), asset: id, at: ctx.at, by: ctx.by, capacity: ctx.capacity } as const
  const where = { provider: result.provider, holder: result.holder }
  if (!result.found) return { ...base, event: "custody-lost", data: { ...where, note: `The factory found no bytes for it on ${result.holder}.` } }
  const digest = digestOf(result.sha256)
  if (!digest) throw new AssetError("invalid", "A custody check carries the digest the factory computed.")
  if (asset.digest && asset.digest !== digest) {
    return { ...base, event: "custody-lost", data: { ...where, note: `The bytes on ${result.holder} are not this asset: their digest is ${digest}, not ${asset.digest}.`, found_digest: digest } }
  }
  return { ...base, event: "custody-verified", data: { ...where, digest, ...(result.bytes !== undefined ? { bytes: result.bytes } : {}), method: "digest check" } }
}

// ── across walks ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Discover assets across the walks a caller may read: by kind, custody state, an audience cleared, or reusable only. */
export function assetsAcross(
  manifests: AssetManifest[],
  options: { kind?: AssetKind; custody?: CustodyState; audience?: AudienceType; reusable?: boolean } = {},
) {
  const items = manifests.flatMap((m) =>
    m.assets
      .filter((a) => (!options.kind || a.kind === options.kind) && (!options.custody || a.custody.state === options.custody))
      .filter((a) => (options.reusable ? a.reuse.offered : true))
      .filter((a) => (options.audience ? a.reuse.audiences.includes(options.audience) : true))
      .map((a) => ({
        screenwalk: m.screenwalk,
        revision: m.revision,
        id: a.id,
        kind: a.kind,
        label: a.label,
        address: a.address,
        ...(a.ref ? { ref: a.ref } : {}),
        custody: a.custody.state,
        reuse_offered: a.reuse.offered,
        ...(a.reuse.offered ? { scopes: a.reuse.scopes, audiences: a.reuse.audiences } : { refused_because: a.reuse.refused_because }),
      })),
  )
  const by_custody = Object.fromEntries(CUSTODY_STATES.map((s) => [s, items.filter((i) => i.custody === s).length])) as Record<CustodyState, number>
  const by_kind: Record<string, number> = {}
  for (const i of items) by_kind[i.kind] = (by_kind[i.kind] ?? 0) + 1
  return { walks: manifests.length, total: items.length, by_custody, by_kind, reuse_offered: items.filter((i) => i.reuse_offered).length, items }
}
