/**
 * The birth of a chapter inside an episode that exists, and the record it leaves
 * in `episode.yaml` (jgwill/Miadi#1347). The contract is `episode-chapter` in
 * `@miadi/episodic-memory-schema`; `mkchapter` (passages) is the command.
 *
 * A chapter gets no episode number and no wheel node: it is a part of an
 * episode, and the episode is what the wheel holds.
 */

import { existsSync } from "node:fs"
import { readdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { isMap, isSeq, parseDocument, type Document } from "yaml"
import {
  CHAPTER_ENTRY_KEYS,
  chapterId,
  chapterScriptFile,
  chapterSlug,
  chapterTitleFromText,
  nextChapterNumber,
  readEpisodeChapters,
  segmentsNamed,
  toEpisodeChapterEntry,
  type ChapterRelation,
  type EpisodeChapterEntry,
  type EpisodeFolderEntry,
} from "@miadi/episodic-memory-schema"
import { episodeManifestPath, missingManifestRemedy, parseEpisodeName } from "./episode.js"

export class ChapterError extends Error {}

export interface OpenChapterInput {
  episodeDir: string
  /** Required for a new chapter; for an existing one, its text's own heading stands in. */
  title?: string
  /** What it answers in the episode's goal. */
  answers?: string
  /** Who opens it: a person's name or a session's address. */
  openedBy?: string
  /** What opened it first (a take, a screenwalk, a mission), then what else it relates to. */
  relatesTo?: readonly ChapterRelation[]
  /** Overrides the title's slug. */
  slug?: string
  /** Record a chapter whose files exist: `chapter-03`, or its whole stem. */
  existing?: string
  now?: Date
  dryRun?: boolean
}

export interface OpenChapterResult {
  entry: EpisodeChapterEntry
  number: number
  /** `miadi-chronicle://596/chapter-03`, with the whole stem when the number names two chapters. */
  address: string
  /** Files written, by name inside the episode's folder. */
  files: string[]
  /** The text's file, written now or found. */
  script?: string
  /** False when an existing chapter was recorded. */
  created: boolean
  /** Keys added to a record that existed. */
  filled: string[]
  dryRun: boolean
}

async function readManifest(path: string): Promise<{ doc: Document; manifest: unknown }> {
  const doc = parseDocument(await readFile(path, "utf8"))
  if (doc.errors.length > 0) throw new ChapterError(`unreadable episode.yaml ${path}: ${doc.errors[0]!.message}`)
  if (!isMap(doc.contents)) throw new ChapterError(`episode.yaml ${path} is not a mapping`)
  const chapters = doc.get("chapters")
  if (chapters !== undefined && chapters !== null && !isSeq(chapters)) {
    throw new ChapterError(`chapters in ${path} is not a list — refusing to overwrite`)
  }
  return { doc, manifest: doc.toJS() }
}

async function folderOf(dir: string): Promise<EpisodeFolderEntry[]> {
  return (await readdir(dir, { withFileTypes: true })).map((entry) => ({ relativePath: entry.name, directory: entry.isDirectory() }))
}

/** The record in the manifest's key order. */
function recordSource(entry: EpisodeChapterEntry): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of CHAPTER_ENTRY_KEYS) if (entry[key] !== undefined) out[key] = entry[key]
  return out
}

/** Add the record, or fill the keys an existing one lacks. Every other line of the manifest survives. */
function record(doc: Document, entry: EpisodeChapterEntry): string[] {
  const chapters = doc.get("chapters")
  if (!isSeq(chapters)) {
    doc.set("chapters", doc.createNode([recordSource(entry)]))
    return []
  }
  const held = chapters.items.find((item) => isMap(item) && item.get("id") === entry.id)
  if (!isMap(held)) {
    doc.addIn(["chapters"], doc.createNode(recordSource(entry)))
    return []
  }
  const filled: string[] = []
  for (const key of CHAPTER_ENTRY_KEYS) {
    if (entry[key] === undefined || (held.get(key) ?? "") !== "") continue
    held.set(key, doc.createNode(entry[key]))
    filled.push(key)
  }
  return filled
}

async function replaceManifest(path: string, text: string): Promise<void> {
  const temporary = `${path}.chapter-${process.pid}`
  await writeFile(temporary, text, { encoding: "utf8", flag: "wx" })
  await rename(temporary, path)
}

/**
 * Open the next chapter of an episode, or record one an agent wrote by hand.
 *
 * A new chapter is one file, `chapter-NN-<slug>-script.md`, holding its title
 * and what it answers, and its record. The number is one past the highest in the
 * folder and the records, and the file is created exclusively, so two openings
 * at once cannot take one name. A chapter that exists keeps its files untouched.
 */
export async function openEpisodeChapter(input: OpenChapterInput): Promise<OpenChapterResult> {
  const manifestPath = episodeManifestPath(input.episodeDir)
  if (!existsSync(manifestPath)) throw new ChapterError(missingManifestRemedy(input.episodeDir))
  const { doc, manifest } = await readManifest(manifestPath)
  const folder = await folderOf(input.episodeDir)
  const chapters = readEpisodeChapters(manifest, folder)
  const answers = input.answers?.trim() || undefined
  const common: Partial<EpisodeChapterEntry> = {
    ...(input.openedBy?.trim() ? { opened_by: input.openedBy.trim() } : {}),
    ...(answers ? { answers } : {}),
    ...(input.relatesTo?.length ? { relates_to: input.relatesTo.map((relation) => ({ ...relation })) } : {}),
  }

  let entry: EpisodeChapterEntry
  let number: number
  let script: string | undefined
  let files: string[] = []
  if (input.existing !== undefined) {
    const named = segmentsNamed(input.existing, chapters.map((chapter) => chapter.id))
    if (named.length === 0) throw new ChapterError(`no chapter ${input.existing} in ${input.episodeDir}`)
    if (named.length > 1) throw new ChapterError(`${input.existing} names ${named.length} chapters; pass the whole stem: ${named.join(", ")}`)
    const chapter = chapters.find((candidate) => candidate.id === named[0])!
    const title = input.title?.trim() || (chapter.script ? chapterTitleFromText(await readFile(join(input.episodeDir, chapter.script), "utf8")) : undefined)
    // No opening date: nobody recorded when it was opened, and today is not it.
    entry = { id: chapter.id, title: title ?? chapter.title, state: "open", ...common }
    number = chapter.number
    script = chapter.script
  } else {
    const title = input.title?.trim()
    if (!title) throw new ChapterError("a new chapter needs a title")
    if (!answers) throw new ChapterError("a new chapter needs what it answers in the episode's goal")
    const slug = chapterSlug(input.slug ?? title)
    if (!slug) throw new ChapterError(`title '${title}' yields an empty slug`)
    number = nextChapterNumber(manifest, folder)
    const id = chapterId(number, slug)
    script = chapterScriptFile(id)
    files = [script]
    entry = { id, title, state: "open", ...common, opened_at: (input.now ?? new Date()).toISOString() }
  }
  // The one reader every surface uses must accept what is about to be written.
  const read = toEpisodeChapterEntry(recordSource(entry))
  if (!read) throw new ChapterError(`the record for ${entry.id} is not a chapter record`)
  entry = read

  const filled = record(doc, entry)
  const episode = parseEpisodeName(basename(input.episodeDir)).number
  const twins = segmentsNamed(`chapter-${number}`, [...new Set([...chapters.map((chapter) => chapter.id), entry.id])])
  const address = `miadi-chronicle://${episode ?? basename(input.episodeDir)}/${twins.length > 1 ? entry.id : chapterId(number)}`
  if (!input.dryRun) {
    if (files.length) {
      const path = join(input.episodeDir, files[0]!)
      try {
        await writeFile(path, `# Chapter ${number} · ${entry.title}\n\n${entry.answers}\n`, { encoding: "utf8", flag: "wx" })
      } catch (error) {
        throw new ChapterError(`${path} could not be created: ${error instanceof Error ? error.message : String(error)}`)
      }
      try {
        await replaceManifest(manifestPath, doc.toString())
      } catch (error) {
        await rm(path, { force: true })
        throw error
      }
    } else {
      await replaceManifest(manifestPath, doc.toString())
    }
  }
  return { entry, number, address, files, ...(script ? { script } : {}), created: input.existing === undefined, filled, dryRun: input.dryRun === true }
}
