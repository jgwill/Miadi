// Proposals an agent wrote for a desk: groups of an episode's beats, kept in
// that episode as `proposals/<name>.yaml` with `for: miadi-chronicle:<N>` naming
// the desk's episode (Episode 120's beat groupings are the first, `10b2cfce`).
//
// The desk reads them and shows them as proposed. When the author accepts a
// group, the desk keeps the acceptance (a suggestion record from the file, and
// the author's decision), and the acceptance makes a version of a prompt in the
// Creative domain whose text is the group's beats, each citing its Ceremonial
// record. The file stays the proposal; nothing here writes to it.
// Ref: jgwill/Miadi#780.
import fs from "node:fs"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { listEpisodes, resolveEpisodeDir } from "@miadi/episode-vessel"
import { parseMiadiChronicleUri } from "@miadi/inquiry-weave/references"
import type { Citation, Suggestion } from "@miadi/authors-desk"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { resolveDeskEpisode, type DeskEpisode } from "./desk-store"
import { refHref } from "@/app/chronicle/lib/takes"

export interface ProposedBeat {
  thread: string
  ref: string
  /** The beat's text as the thread record keeps it, or null when the ref is not in the record. */
  what: string | null
  threadAddress: string
  /** Where the ref opens: a commit, or a take in whichever episode holds it. */
  href: string | null
}

export interface ProposedGroup {
  id: string
  name: string
  why: string
  /** `<file address>#<id>` */
  address: string
  beats: ProposedBeat[]
  /** The suggestion record an acceptance keeps at the desk. */
  suggestionId: string
  /** The Creative prompt an acceptance makes a version of. */
  promptName: string
  /** The exact text that version would have. */
  promptText: string
}

export interface ProposalFile {
  address: string
  from: DeskEpisode
  proposedBy: string
  /** The proposer as a reader names them: a companion seat `episode-<N>-<persona>-companion` is its persona. */
  proposer: string
  proposedAt: string
  groups: ProposedGroup[]
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)

function readYaml(file: string): Rec | null {
  try {
    const value = load(fs.readFileSync(file, "utf8"), { schema: JSON_SCHEMA })
    return isRec(value) ? value : null
  } catch {
    return null
  }
}

/** Does `for` name this episode? It may be one address or a list. */
function namesEpisode(value: unknown, episode: DeskEpisode): boolean {
  const list = Array.isArray(value) ? value : [value]
  return list.some((entry) => {
    const uri = typeof entry === "string" ? parseMiadiChronicleUri(entry) : null
    if (!uri || uri.segments.length !== 1) return false
    try {
      return resolveDeskEpisode(uri.segments[0]!).name === episode.name
    } catch {
      return false
    }
  })
}

/** The beats of a thread record, by thread code and ref. */
function beatTexts(dir: string): Map<string, string> {
  const map = new Map<string, string>()
  const record = readYaml(path.join(dir, "threads.yaml"))
  for (const thread of Array.isArray(record?.threads) ? record!.threads : []) {
    if (!isRec(thread) || !str(thread.code)) continue
    for (const beat of Array.isArray(thread.beats) ? thread.beats : []) {
      if (isRec(beat) && beat.ref !== undefined) map.set(`${thread.code}|${String(beat.ref)}`, String(beat.what ?? ""))
    }
  }
  return map
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/\.ya?ml$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

function promptTextOf(group: { name: string; why: string; beats: ProposedBeat[] }, proposedBy: string, fileAddress: string): string {
  const lines = [group.name, "", group.why, "", "Beats, as the Ceremonial record keeps them:"]
  for (const beat of group.beats) {
    lines.push(`- ${beat.what ?? "(not in the record)"} (${beat.threadAddress}, ${beat.ref})`)
  }
  lines.push("", `Proposed by ${proposedBy} in ${fileAddress}.`)
  return lines.join("\n")
}

/** `episode-120-mia-companion` → `Mia`; any other name as written. */
export function proposerName(by: string): string {
  const m = /^episode-\d+-(?:\d{10}-)?([a-z]+)-companion$/i.exec(by)
  return m ? m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1).toLowerCase() : by
}

/** Every proposals file that names this desk's episode, its groups resolved. */
export function proposalsFor(episode: DeskEpisode): ProposalFile[] {
  const root = chronicleRoot()
  const files: ProposalFile[] = []
  for (const summary of listEpisodes({ root })) {
    let dir: string
    try {
      dir = resolveEpisodeDir(summary.episodePath, { root }).dir
    } catch {
      continue
    }
    const folder = path.join(dir, "proposals")
    let names: string[] = []
    try {
      if (!fs.lstatSync(folder).isDirectory()) continue
      names = fs.readdirSync(folder).filter((name) => /\.ya?ml$/.test(name) && !name.startsWith(".")).sort()
    } catch {
      continue
    }
    for (const name of names) {
      const record = readYaml(path.join(folder, name))
      if (!record || !Array.isArray(record.groups) || !namesEpisode(record.for, episode)) continue
      let from: DeskEpisode
      try {
        from = resolveDeskEpisode(summary.episodePath)
      } catch {
        continue
      }
      const address = `${from.address}/proposals/${name}`
      const proposedBy = str(record.proposed_by) ?? "an agent"
      const texts = beatTexts(dir)
      const stem = slug(name)
      const groups: ProposedGroup[] = []
      for (const raw of record.groups) {
        if (!isRec(raw) || !str(raw.id)) continue
        const id = slug(String(raw.id))
        const beats: ProposedBeat[] = (Array.isArray(raw.beats) ? raw.beats : []).filter(isRec).map((beat) => {
          const thread = String(beat.thread ?? "")
          const ref = String(beat.ref ?? "")
          return { thread, ref, what: texts.get(`${thread}|${ref}`) ?? null, threadAddress: `${from.address}/threads.yaml#${thread}`, href: ref ? refHref(ref, from.address) : null }
        })
        const group = { name: str(raw.name) ?? id, why: str(raw.why) ?? "", beats }
        groups.push({
          id,
          ...group,
          address: `${address}#${id}`,
          suggestionId: `proposal-ep${from.number}-${stem}-${id}`,
          promptName: `miadiDesk-ep${from.number}-${stem}-${id}`,
          promptText: promptTextOf(group, proposedBy, address),
        })
      }
      files.push({ address, from, proposedBy, proposer: proposerName(proposedBy), proposedAt: str(record.proposed_at) ?? "", groups })
    }
  }
  return files
}

/** The suggestion record an acceptance keeps: the proposer's words, the file and each thread as sources. */
export function suggestionOfGroup(file: ProposalFile, group: ProposedGroup): Omit<Suggestion, "decisions"> {
  const threads = [...new Set(group.beats.map((beat) => beat.threadAddress))]
  const sources: Citation[] = [
    { address: group.address, claimStatus: "proposed" },
    ...threads.map((address) => ({ address, claimStatus: "agent-reported" as const })),
  ]
  const at = Date.parse(file.proposedAt) ? new Date(Date.parse(file.proposedAt)).toISOString() : new Date().toISOString()
  return {
    id: group.suggestionId,
    surface: "spark",
    text: group.why ? `${group.name}. ${group.why}` : group.name,
    by: file.proposedBy,
    at,
    sources,
    rationale: `A group of ${group.beats.length} beats proposed in ${file.address}; accepting it makes a version of the Creative prompt ${group.promptName}.`,
  }
}

/** The Creative version an acceptance makes, as a draft for the provider. */
export function draftOfGroup(file: ProposalFile, group: ProposedGroup, desk: { address: string; acceptedBy: string }) {
  return {
    name: group.promptName,
    text: group.promptText,
    labels: ["accepted"],
    tags: ["authors-desk", "from-ceremony"],
    config: {
      source: group.address,
      proposed_by: file.proposedBy,
      accepted_by: desk.acceptedBy,
      desk: desk.address,
      cites: [...new Set(group.beats.map((beat) => beat.threadAddress))],
      beats: group.beats.map(({ thread, ref, threadAddress }) => ({ thread, ref, address: threadAddress })),
    },
    commitMessage: `Accepted at the Author's Desk by ${desk.acceptedBy}`,
  }
}
