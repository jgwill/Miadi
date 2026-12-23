/**
 * A chapter or an episode: the rule, and what an agent looks at to answer it
 * (jgwill/Miadi#1347).
 *
 * The rule is specified in `rispecs/episode-addressing/episode-addressing.spec.md`
 * § Decision rule; this module holds the words every door shows, so `mkepisode`,
 * `chronicle_episode_mint` and the skills say the same thing. Beside the rule a
 * door shows the episodes nearest the new goal, because the answer depends on
 * them: work that belongs to an open episode's goal was minted as an episode of
 * its own whenever nobody looked (2026-12-22, "598").
 *
 * The door shows, the agent answers. A decision model was measured on sixteen
 * cases of the chronicle and named the right branch in ten, so no door lets it
 * decide (jgwill/miadi-orchestration-kit#222).
 */

import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { readEpisodeChapters } from "@miadi/episodic-memory-schema"
import { parseEpisodeName } from "./episode.js"
import type { LineageField } from "./lineage.js"

/** The four branches, in the order they are asked. */
export const EPISODE_BRANCHES = ["chapter", "made_again", "starts_from", "separate"] as const
export type EpisodeBranch = (typeof EPISODE_BRANCHES)[number]

export interface EpisodeBranchRule {
  branch: EpisodeBranch
  /** When it holds. The first one that holds is the answer. */
  holds: string
  /** What the agent does then. */
  does: string
  /** The lineage field a new episode writes toward the other one. */
  lineage?: LineageField
}

export const CHAPTER_OR_EPISODE_RULE: readonly EpisodeBranchRule[] = [
  {
    branch: "chapter",
    holds: "Its result serves the goal an open episode already states. The result is the test: it is a chapter even when it is large.",
    does: "Open a chapter in that episode. No new number.",
  },
  {
    branch: "made_again",
    holds: "It makes the same goal another way, and both makings should stay.",
    does: "Mint an episode with branch_of toward the first.",
    lineage: "branch_of",
  },
  {
    branch: "starts_from",
    holds: "It starts from what an earlier episode made, asked or left open, and has a result of its own. That episode may still be open.",
    does: "Mint an episode with continues_from toward it.",
    lineage: "continues_from",
  },
  {
    branch: "separate",
    holds: "None of the above.",
    does: "Mint an episode. relates_to records a kinship when there is one.",
  },
]

/** `made-again`, `made_again` and `branch_of` alike; undefined when it names no branch. */
export function parseEpisodeBranch(raw: unknown): EpisodeBranch | undefined {
  if (typeof raw !== "string") return undefined
  const word = raw.trim().toLowerCase().replace(/-/g, "_")
  if (word === "branch_of") return "made_again"
  if (word === "continues_from") return "starts_from"
  if (word === "new") return "separate"
  return (EPISODE_BRANCHES as readonly string[]).includes(word) ? (word as EpisodeBranch) : undefined
}

export interface NearEpisode {
  name: string
  number: number
  title: string
  goal?: string
  date: string
  status?: string
  /** Chapters it holds, so an agent sees how it already divides its goal. */
  chapters: number
  /** Why it is shown: its number is named, references are shared, its words are close, or it is recent. */
  because: "named" | "shared-reference" | "close-words" | "recent"
  score: number
}

export interface NearestEpisodesInput {
  title: string
  goal: string
  references?: readonly string[]
  /** The episode being asked about, when its folder already exists. */
  exclude?: string
  /** How many of the nearest, then how many of the most recent that are not among them. */
  nearest?: number
  recent?: number
}

const STOP = new Set(
  ("the a an and or of to in on for with by from at is are was were be as it its this that these those into so what when " +
    "where who how not no one own their they we you can will has have had which than then there about after before each every " +
    "all any more other through episode episodes chronicle miadi new exists exist work le la les de des du et un une dans pour " +
    "par sur que qui est").split(" "),
)

function words(text: string | undefined): string[] {
  return (text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word))
    .map((word) => word.replace(/ies$/, "y").replace(/s$/, ""))
}

const EPISODE_MENTION = /(?:\bepisodes?\s+|\bep|miadi-chronicle:(?:\/\/)?)0*(\d{1,4})\b/gi

/** Adopted folders carry this sentence where a goal should be: it says nothing about the episode. */
const NO_GOAL = /^Not stated when this folder was made/

interface Candidate {
  name: string
  number: number
  date: string
  title: string
  goal?: string
  status?: string
  references: string[]
  chapters: number
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

async function candidatesOf(chronicleRoot: string): Promise<Candidate[]> {
  const names = (await readdir(chronicleRoot)).filter((name) => /^\d{4}-\d{2}-\d{2}-episode-\d+-./.test(name))
  return Promise.all(
    names.map(async (name) => {
      const identity = parseEpisodeName(name)
      const dir = join(chronicleRoot, name)
      let manifest: Record<string, unknown> = {}
      try {
        const read = parse(await readFile(join(dir, "episode.yaml"), "utf8")) as unknown
        if (typeof read === "object" && read !== null) manifest = read as Record<string, unknown>
      } catch {
        // A folder without a readable manifest still stands by its name.
      }
      const goal = text(manifest.goal)
      const folder = await readdir(dir).catch(() => [])
      return {
        name,
        number: identity.number!,
        date: identity.date!,
        title: text(manifest.title) ?? identity.slug!.replace(/-/g, " "),
        ...(goal && !NO_GOAL.test(goal) ? { goal } : {}),
        ...(text(manifest.status) ? { status: text(manifest.status) } : {}),
        references: Array.isArray(manifest.references) ? manifest.references.map(String) : [],
        chapters: readEpisodeChapters(manifest, folder).length,
      }
    }),
  )
}

/** Two words that follow each other in a title, everyday ones included: "what an", "an episode". */
const PAIR = "_"
const PAIR_WEIGHT = 0.75

function pairs(title: string): string[] {
  const all = title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean)
  return all.slice(1).map((word, index) => `${all[index]}${PAIR}${word}`)
}

function counts(title: string, goal: string | undefined): Map<string, number> {
  const out = new Map<string, number>()
  const own = words(title)
  for (const word of [...own, ...own, ...words(goal), ...pairs(title)]) out.set(word, (out.get(word) ?? 0) + 1)
  return out
}

/**
 * The episodes to look at before minting: the nearest to this title, goal and
 * references, then the most recent.
 *
 * Words weigh by rarity across the chronicle, the title twice, and so do the
 * pairs of words in a title, or "What an episode holds" would leave one word to
 * find it by. A shared reference and a recent date add a little; an episode whose
 * number the text names comes first. On 2026-12-23 the default eight held the
 * episode the manifest continues or branches from in 49 of 59 edges.
 */
export async function nearestEpisodes(chronicleRoot: string, input: NearestEpisodesInput): Promise<NearEpisode[]> {
  const candidates = (await candidatesOf(chronicleRoot)).filter((candidate) => candidate.name !== input.exclude)
  const documents = candidates.map((candidate) => counts(candidate.title, candidate.goal))
  const frequency = new Map<string, number>()
  for (const document of documents) for (const word of document.keys()) frequency.set(word, (frequency.get(word) ?? 0) + 1)
  const weigh = (document: Map<string, number>) => {
    const weights = new Map<string, number>()
    let sum = 0
    for (const [word, count] of document) {
      const weight = (word.includes(PAIR) ? PAIR_WEIGHT : 1) * (1 + Math.log(count)) * Math.log((documents.length + 1) / ((frequency.get(word) ?? 0) + 1))
      weights.set(word, weight)
      sum += weight * weight
    }
    return { weights, norm: Math.sqrt(sum) || 1 }
  }
  const wanted = weigh(counts(input.title, input.goal))
  const references = input.references ?? []
  const named = new Set([...[input.title, input.goal, ...references].join(" ").matchAll(EPISODE_MENTION)].map((match) => Number(match[1])))
  const newest = Math.max(...candidates.map((candidate) => Date.parse(candidate.date)), 0)

  const ranked = candidates
    .map((candidate, index) => {
      const own = weigh(documents[index]!)
      let words = 0
      for (const [word, weight] of wanted.weights) words += weight * (own.weights.get(word) ?? 0)
      words /= wanted.norm * own.norm
      const shared = Math.min(2, references.filter((reference) => candidate.references.includes(reference)).length)
      const age = (newest - Date.parse(candidate.date)) / 86_400_000
      const score = words + 0.15 * shared + 0.1 * Math.exp(-age / 14) + (named.has(candidate.number) ? 1 : 0)
      const because: NearEpisode["because"] = named.has(candidate.number) ? "named" : shared ? "shared-reference" : "close-words"
      return { candidate, score, because }
    })
    .sort((left, right) => right.score - left.score || right.candidate.number - left.candidate.number)

  const shown = ranked.slice(0, input.nearest ?? 5)
  const recent = ranked
    .filter((item) => !shown.includes(item))
    .sort((left, right) => right.candidate.date.localeCompare(left.candidate.date) || right.candidate.number - left.candidate.number)
    .slice(0, input.recent ?? 3)
    .map((item) => ({ ...item, because: "recent" as const }))
  return [...shown, ...recent].map(({ candidate, score, because }) => ({
    name: candidate.name,
    number: candidate.number,
    title: candidate.title,
    ...(candidate.goal ? { goal: candidate.goal } : {}),
    date: candidate.date,
    ...(candidate.status ? { status: candidate.status } : {}),
    chapters: candidate.chapters,
    because,
    score: Math.round(score * 1000) / 1000,
  }))
}

const BECAUSE: Record<NearEpisode["because"], string> = {
  named: "named in the goal",
  "shared-reference": "shares a reference",
  "close-words": "close in words",
  recent: "recent",
}

function clip(value: string, limit: number): string {
  const line = value.replace(/\s+/g, " ").trim()
  return line.length <= limit ? line : `${line.slice(0, limit - 1).trimEnd()}…`
}

/** An episode is open until its `status` says one of these. */
const CLOSED = /^(?:closed|abandoned)$/i

/** The rule and the episodes to look at, as a terminal prints them. */
export function chapterOrEpisodeLines(near: readonly NearEpisode[]): string[] {
  return [
    "A chapter or an episode? The first that holds is the answer:",
    ...CHAPTER_OR_EPISODE_RULE.map((rule, index) => `  ${index + 1}. ${rule.branch}: ${rule.holds} ${rule.does}`),
    ...(near.length ? ["Episodes to look at:"] : []),
    ...near.map(
      (episode) =>
        `  miadi-chronicle://${episode.number}  ${clip(episode.title, 90)}  (${episode.date}, ${BECAUSE[episode.because]}${episode.chapters ? `, ${episode.chapters} chapter${episode.chapters > 1 ? "s" : ""}` : ""}${CLOSED.test(episode.status ?? "") ? `, ${episode.status}` : ""})` +
        (episode.goal ? `\n      goal: ${clip(episode.goal, 220)}` : ""),
    ),
  ]
}

/** What an agent answers at a mint, and what the manifest keeps of it. */
export interface EpisodeBranchAnswer {
  branch: EpisodeBranch
  /** The other episode, for `made_again` and `starts_from`. */
  of?: string
  /**
   * Why this branch holds, in a sentence. The manifest keeps it once: as the
   * `relation` of the lineage edge when the branch writes one, else as
   * `opened_as.reason`.
   */
  reason: string
}
