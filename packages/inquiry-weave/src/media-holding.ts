/**
 * A finished piece of media entering an episode's own record (jgwill/Miadi#1390, jgwill/Miadi#1218).
 *
 * One of two records takes the address, never both:
 *   - `film/<folder>/film.json` (schema miadi.film.v1), `versions[].media`, for a version the film already lists
 *   - `episode.yaml`, an entry under `media:`, for any other piece
 *
 * Only that field is written: the text around it is kept as it was, and the result is parsed and compared with what
 * was meant before it touches the disk. A piece already recorded there is answered as it is, with no commit. The
 * commit holds that one file, so nobody else's work in the episode's folder goes out with it, and a record that
 * carries uncommitted changes is refused rather than committed for its author.
 *
 * The bytes are not here. They are kept by the media door (packages/media-door), and whoever calls this has checked
 * them against the digest. Takes, captures, ceremony files and a companion's voice are refused by
 * `refusePrivateMedia` (private-media.ts).
 */

import { existsSync, lstatSync } from "node:fs"
import { readFile, readdir, writeFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { isDeepStrictEqual } from "node:util"
import { isMap, isSeq, parse, parseDocument, stringify } from "yaml"
import type { EpisodeIdentity } from "./episode.js"
import { chronicleGitRoot, integrateOrigin, landPaths, observeGit, preflightChronicle, withChronicleLock, type LandPathsResult } from "./git-landing.js"
import { EpisodeServiceError, resolveDoorEpisode, type EpisodeDoorContext } from "./mint.js"

export type MediaTarget = { kind: "piece"; name?: string } | { kind: "film_version"; film: string; version: string }

export interface EpisodeMediaInput {
  target: MediaTarget
  title: string
  /** The bytes' SHA-256, 64 lowercase hex. The address is `miadi-media:<sha256>`. */
  sha256: string
  bytes: number
  mime_type: string
  /** Who asked, who approved, and the request it answers: written with a piece, and in the commit. */
  requested_by?: string
  approved_by?: string
  request?: string
}

export interface EpisodeMediaPlan {
  /** The record, relative to the episode's folder. */
  file: string
  address: string
  /** The path the media door opens it at, after its own address: `<episode number>/<name>[/<version>]`, else `o/<sha256>`. */
  opens: string
  /** The record already holds this very piece there. Nothing is written. */
  already: boolean
  before: string
  after: string
}

export interface EpisodeMediaResult {
  episode: { path: string; number: number | null }
  file: string
  address: string
  opens: string
  already: boolean
  dry_run: boolean
  landing?: LandPathsResult
}

const DIGEST = /^[0-9a-f]{64}$/
/** The names and versions the media door opens (packages/media-door/src/pages.ts and door.ts). */
export const MEDIA_NAME = /^[a-z0-9][a-z0-9-]{0,79}$/
/** The nearest name an address can hold, or an empty text when nothing of it can (`plainPieceName` in lib/piece-address.ts). */
const plainName = (name: string) =>
  name.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-/, "").slice(0, 80).replace(/-$/, "")
const FILM_VERSION = /^v\d{1,3}$/
/** What a browser plays or shows and cannot run: no HTML, no SVG. */
export const MEDIA_TYPES = /^(?:audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|image\/(?:png|jpeg|gif|webp|avif)|application\/pdf)$/
const invalid: (message: string) => never = (message) => {
  throw new EpisodeServiceError("invalid_media", message)
}
const conflict: (message: string) => never = (message) => {
  throw new EpisodeServiceError("media_conflict", message)
}

/** Whether a piece can be delivered at all, by its shape alone. It reads no file. */
export function checkEpisodeMedia(input: EpisodeMediaInput): void {
  if (!DIGEST.test(input.sha256)) invalid("sha256 is 64 lowercase hexadecimal characters.")
  if (!Number.isSafeInteger(input.bytes) || input.bytes < 1) invalid("bytes is the size of the file, a whole number above 0.")
  if (!MEDIA_TYPES.test(input.mime_type)) invalid(`${input.mime_type} is not delivered here: audio, video, PNG, JPEG, GIF, WebP, AVIF or PDF.`)
  if (!input.title.trim() || input.title.length > 200 || /[\r\n]/.test(input.title)) invalid("title is one line of at most 200 characters.")
  if (input.target.kind === "piece" && input.target.name !== undefined && !MEDIA_NAME.test(input.target.name)) invalid("name is lowercase letters, digits and hyphens, at most 80 characters.")
  if (input.target.kind === "film_version" && !FILM_VERSION.test(input.target.version)) invalid("version is written v1, v2, and so on.")
}

interface FilmRecord {
  file: string
  text: string
  film: Record<string, any>
}

/** As the media door reads them (packages/media-door/src/pages.ts): a linked folder or file is not a film's, and one that cannot be read is left out alone. */
async function filmRecords(dir: string): Promise<FilmRecord[]> {
  const root = join(dir, "film")
  if (!lstatSync(root, { throwIfNoEntry: false })?.isDirectory()) return []
  const out: FilmRecord[] = []
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const file = `film/${entry.name}/film.json`
    if (!entry.isDirectory() || !lstatSync(join(dir, file), { throwIfNoEntry: false })?.isFile()) continue
    try {
      const text = await readFile(join(dir, file), "utf8")
      const film = JSON.parse(text)
      if (film?.schema === "miadi.film.v1") out.push({ file, text, film })
    } catch {
      // A film being written by hand is named when it is the one asked for: no record answers to it.
    }
  }
  return out
}

/** The versions a film lists, without what is not a version. */
const versionsOf = (film: Record<string, any>): Record<string, any>[] => (Array.isArray(film.versions) ? film.versions.filter((v: unknown) => v && typeof v === "object") : [])
const addressOf = (value: unknown): string | null => (typeof value === "string" ? (/^miadi-media:(?:\/\/)?([0-9a-f]{64})$/.exec(value.trim())?.[1] ?? null) : null)

/** film.json with one line added to one version, after its render. Null when the file is not laid out one field a line. */
function withVersionMedia(record: FilmRecord, version: string, address: string): string | null {
  const wanted = structuredClone(record.film)
  wanted.versions.find((v: any) => v?.version === version).media = address
  const lines = record.text.split("\n")
  for (let i = 0; i < lines.length; i++) {
    const field = /^(\s+)"version": ("(?:[^"\\]|\\.)*"),?\s*$/.exec(lines[i]!)
    if (!field || JSON.parse(field[2]!) !== version) continue
    // The object's own fields share its indentation: walk to its render, or stay on its version.
    let after = i
    for (let j = i + 1; j < lines.length && lines[j]!.startsWith(field[1]!); j++) if (lines[j]!.startsWith(`${field[1]}"render": `)) after = j
    for (const candidate of new Set([after, i])) {
      const line = lines[candidate]!
      const comma = line.trimEnd().endsWith(",")
      const next = [...lines]
      next.splice(candidate, 1, comma ? line : `${line},`, `${field[1]}"media": ${JSON.stringify(address)}${comma ? "," : ""}`)
      const text = next.join("\n")
      try {
        if (isDeepStrictEqual(JSON.parse(text), wanted)) return text
      } catch {
        // not that line
      }
    }
  }
  return null
}

/** episode.yaml with one entry added under `media:`, every other character kept. Null when it cannot be added so. */
function withMediaEntry(text: string, entry: Record<string, unknown>): string | null {
  const doc = parseDocument(text)
  if (doc.errors.length || !isMap(doc.contents)) return null
  const before = parse(text) as Record<string, unknown>
  const held = Array.isArray(before.media) ? before.media : []
  if (before.media !== undefined && before.media !== null && !Array.isArray(before.media)) return null
  const wanted = { ...before, media: [...held, entry] }
  const block = (indent: number) =>
    stringify([entry], { lineWidth: 0, defaultStringType: "QUOTE_DOUBLE", defaultKeyType: "PLAIN" })
      .trimEnd()
      .split("\n")
      .map((l) => `${" ".repeat(indent)}${l}`)
      .join("\n")
  const list = doc.get("media", true)
  let after: string
  if (isSeq(list) && !list.flow && list.items.length && list.range) {
    const start = list.range[0]
    const indent = start - (text.lastIndexOf("\n", start - 1) + 1)
    // The last item's end, before the blank lines and comments that follow the list.
    const last = list.items[list.items.length - 1] as { range?: [number, number, number] | null }
    let end = last.range ? last.range[1] : list.range[1]
    while (end > 0 && /\s/.test(text[end - 1]!)) end--
    const eol = text.indexOf("\n", end)
    const at = eol < 0 ? text.length : eol
    after = `${text.slice(0, at)}\n${block(indent)}${text.slice(at)}`
  } else if (!doc.has("media")) {
    after = `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}media:\n${block(2)}\n`
  } else {
    // `media:` with nothing under it, or `media: []`: the key's own line is replaced.
    const line = /^media:[ \t]*(?:\[[ \t]*\]|null|~)?[ \t]*$/m
    if (!line.test(text)) return null
    after = text.replace(line, () => `media:\n${block(2)}`)
  }
  try {
    return isDeepStrictEqual(parse(after), wanted) ? after : null
  } catch {
    return null
  }
}

/** What recording this piece would change in the episode, with every reason to refuse found before anything is stored. */
export async function planEpisodeMedia(identity: EpisodeIdentity, input: EpisodeMediaInput, now = new Date()): Promise<EpisodeMediaPlan> {
  checkEpisodeMedia(input)
  const address = `miadi-media:${input.sha256}`
  const films = await filmRecords(identity.dir)
  const short = (name: string, version?: string) => (identity.number != null && MEDIA_NAME.test(name) ? `${identity.number}/${name}${version ? `/${version}` : ""}` : `o/${input.sha256}`)

  if (input.target.kind === "film_version") {
    const { film: name, version } = input.target
    const named = films.filter((f) => f.film.name === name || f.film.short === name)
    if (named.length !== 1) invalid(named.length ? `Several films of this episode are named ${name}.` : `This episode has no film named ${name}.`)
    const record = named[0]!
    const listed = versionsOf(record.film).filter((v) => v.version === version)
    if (listed.length !== 1) invalid(`${record.file} lists no version ${version}, so there is nothing to give a file to.`)
    const base = { file: record.file, address, opens: short(record.film.name, version), before: record.text }
    if (listed[0]!.media !== undefined && listed[0]!.media !== null) {
      if (addressOf(listed[0]!.media) === input.sha256) return { ...base, already: true, after: record.text }
      conflict(`${version} of ${name} already has another file. A version keeps the file it was given: a changed film is a new version.`)
    }
    if (!MEDIA_NAME.test(record.film.name)) {
      const plain = plainName(String(record.film.name))
      invalid(`${record.file} names this film "${record.film.name}", and an address cannot hold that name. It holds lowercase letters without accents, digits and hyphens, 80 at most. ${plain ? `Write "name": "${plain}" there` : "Give it such a name there"}, then ask again.`)
    }
    const made = (Array.isArray(record.film.made) ? record.film.made : []).filter((m: any) => m?.path && m.path === listed[0]!.render && typeof m.sha256 === "string")
    if (made.length && !made.some((m: any) => m.sha256 === input.sha256)) conflict(`The file is not the one ${record.file} recorded for ${version}: its SHA-256 differs.`)
    const after = withVersionMedia(record, version, address)
    if (after === null) return conflict(`${record.file} is not laid out one field a line, so the address cannot be added alone.`)
    return { ...base, already: false, after }
  }

  const file = "episode.yaml"
  const path = join(identity.dir, file)
  if (!existsSync(path)) throw new EpisodeServiceError("manifest_missing", "This episode has no episode.yaml.")
  const before = await readFile(path, "utf8")
  let held: Record<string, any>[] = []
  try {
    const media = (parse(before) as { media?: unknown } | null)?.media
    held = Array.isArray(media) ? media.filter((e) => e && typeof e === "object") : []
  } catch {
    conflict("This episode's episode.yaml does not parse, so nothing is added to it.")
  }
  const name = input.target.name
  const there = held.find((e) => addressOf(e.address) === input.sha256)
  if (there) {
    // The last entry that carries a name is the one the door opens by it.
    const opened = typeof there.name === "string" && held.filter((e) => e.name === there.name).pop() === there ? short(there.name) : `o/${input.sha256}`
    return { file, address, opens: opened, already: true, before, after: before }
  }
  const inFilm = films.find((f) => versionsOf(f.film).some((v) => addressOf(v.media) === input.sha256))
  if (inFilm) conflict(`This file is already a version of ${inFilm.film.name}, in ${inFilm.file}.`)
  if (name && (held.some((e) => e.name === name) || films.some((f) => f.film.name === name || f.film.short === name))) conflict(`${name} already opens another piece of this episode. Choose another name.`)
  const entry = {
    address,
    ...(name ? { name } : {}),
    title: input.title.trim(),
    mime: input.mime_type,
    bytes: input.bytes,
    stage: "distributed",
    nature: "rendering",
    ...(input.requested_by ? { by: input.requested_by } : {}),
    ...(input.approved_by ? { approved_by: input.approved_by } : {}),
    ...(input.request ? { request: input.request } : {}),
    added: now.toISOString(),
  }
  const after = withMediaEntry(before, entry)
  if (after === null) return conflict("An entry cannot be added under media: of this episode.yaml without changing something else.")
  return { file, address, opens: name ? short(name) : `o/${input.sha256}`, already: false, before, after }
}

/** One line of a commit message, whatever a person wrote in a title. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim()

/**
 * Record a stored piece in its episode and land the one file that names it. With `dryRun`, say what would be written
 * and change nothing. Called again with the same piece, it writes nothing more.
 */
export async function attachEpisodeMedia(context: EpisodeDoorContext, ref: string, input: EpisodeMediaInput, options: { dryRun?: boolean } = {}): Promise<EpisodeMediaResult> {
  checkEpisodeMedia(input)
  const identity = await resolveDoorEpisode(context, ref)
  const gitRoot = context.gitRoot ?? (context.gitRoot = await chronicleGitRoot(context.chronicleRoot))
  const now = context.now ? context.now() : new Date()
  return withChronicleLock(gitRoot, async () => {
    const preflight = await preflightChronicle(gitRoot)
    if (!preflight.ok) throw new EpisodeServiceError(preflight.code!, preflight.message!)
    // What another host pushed is read first, so the record written is the one everybody holds.
    if (!options.dryRun) await integrateOrigin(gitRoot)
    const plan = await planEpisodeMedia(identity, input, now)
    const answer = { episode: { path: identity.name, number: identity.number ?? null }, file: plan.file, address: plan.address, opens: plan.opens, already: plan.already }
    const path = join(identity.dir, plan.file)
    const rel = relative(gitRoot, path)
    const dirty = await observeGit(gitRoot, ["status", "--porcelain", "--", rel])
    // A record already written here whose commit did not go through is landed now, when it is all that changed.
    const own = dirty.ok && dirty.out !== "" && plan.already && (await onlyOwnChange(gitRoot, rel, plan, input))
    if (dirty.ok && dirty.out !== "" && !own) throw new EpisodeServiceError("chronicle_busy", `${plan.file} of this episode has changes nobody committed yet. Nothing was written. Ask again once they are committed.`)
    if (options.dryRun || (plan.already && !own)) return { ...answer, dry_run: options.dryRun === true }
    if (!plan.already) await writeFile(path, plan.after, "utf8")
    const who = [input.requested_by && `Asked by ${oneLine(input.requested_by)}`, input.approved_by && `approved by ${oneLine(input.approved_by)}`].filter(Boolean).join(", ")
    const landing = await landPaths({
      gitRoot,
      paths: [rel],
      subject: `ep${identity.number ?? "?"}: media ${oneLine(input.title).slice(0, 100)}`,
      body: [`Finished media delivered through POST /api/chronicle/episodes/{ref}/media.`, "", `Media: ${plan.address}`, ...(who ? [`${who}.`] : []), ...(input.request ? [`Request: ${oneLine(input.request)}`] : []), "", "Minted-By: miadi-api"].join("\n"),
    })
    return { ...answer, dry_run: false, landing }
  })
}

/** Whether the uncommitted change in the record is this very piece's own, left by a commit that failed. */
async function onlyOwnChange(gitRoot: string, rel: string, plan: EpisodeMediaPlan, input: EpisodeMediaInput): Promise<boolean> {
  const diff = await observeGit(gitRoot, ["diff", "HEAD", "--unified=0", "--no-color", "--", rel])
  if (!diff.ok) return false
  const changed = diff.out.split("\n").filter((l) => /^[+-](?![+-]{2} )/.test(l))
  return changed.length > 0 && changed.every((l) => l.startsWith("+")) && changed.some((l) => l.includes(input.sha256)) && changed.length <= (plan.file === "episode.yaml" ? 12 : 1)
}
