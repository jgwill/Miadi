/**
 * An episode's conversation with its companion seat, for the room's Companion card
 * and the conversation page (`/chronicle/<episode>/companion`).
 *
 * The takes are recordings under `captures/`, which the room keeps from a reader
 * who may not write there (`@miadi/episode-vessel` `OUTSIDE_THE_ROOM`, jgwill/Miadi#712),
 * so they are read only for a writer. A writer also reads every reply record the
 * companion's phone page keeps. Any other reader sees the replies the seat voiced, as
 * voiced: the room listed those voices one by one before, so they were already public.
 *
 * The marks on the episode's drawings, with the threads the seat answered in, reach the
 * same readers as the conversation: the room's Diagrams section shows each drawing with
 * its marks by the same answer (`lib/private-exchange.ts`). The thread
 * carries a mark's author and repliers by name and role only, never their ids.
 *
 * Server-only. `@miadi/companion-ui/node` reads the files.
 */

import { execFile } from "node:child_process"
import {
  buildCompanionThread,
  speakable,
  type CompanionReply,
  type CompanionThread,
  type CompanionTurn,
  type CompanionVoice,
} from "@miadi/companion-ui/thread"
import { COMPANION_SEATS, seatLabel } from "@miadi/companion-ui/seat"
import { seatSession } from "./handoff"
import {
  companionRepliesDir,
  readCompanionForks,
  readCompanionMarks,
  readCompanionReplies,
  readCompanionTakes,
  type CompanionFork,
} from "@miadi/companion-ui/node"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "./getManifest"
import { readFrom } from "@/lib/private-exchange"

export interface EpisodeCompanionView {
  thread: CompanionThread
  forks: CompanionFork[]
  /** True when this reader is not shown the takes. */
  takesWithheld: boolean
}

/** Hosts that are this Miadi: a link to one of them opens as a path, so it works from any of them. */
export function ownHosts(env: NodeJS.ProcessEnv): Set<string> {
  const hosts = new Set(["localhost", "127.0.0.1"])
  const service = env.MIADI_TRUST_TAILNET_SERVICE?.trim().toLowerCase()
  if (service) hosts.add(service)
  for (const base of [env.MIADI_URL_BASE, env.MIADI_CHRONICLE_URL_BASE]) {
    try {
      if (base) hosts.add(new URL(base.replace(/^["']|["']$/g, "")).hostname.toLowerCase())
    } catch {
      // not a URL
    }
  }
  return hosts
}

/** A reply card's link to this Miadi (the phone page writes the tailnet address) becomes a path. */
export function localHref(href: string, hosts: Set<string>): string {
  try {
    const url = new URL(href)
    return hosts.has(url.hostname.toLowerCase()) ? `${url.pathname}${url.search}${url.hash}` : href
  } catch {
    return href
  }
}

/** When a take was recorded, from its id (`yymmddhhmmss`, this host's time). A reply to it is read from the same moment. */
const takenAt = (take: string): string => {
  const [y, mo, d, h, mi, s] = (take.match(/\d\d/g) ?? []).map(Number)
  const at = new Date(2000 + (y ?? 0), (mo ?? 1) - 1, d, h, mi, s)
  return Number.isNaN(at.getTime()) ? "" : at.toISOString()
}

export function readEpisodeCompanion(
  episode: string,
  voices: readonly CompanionVoice[],
  { mayWrite, voicesRead = true, from = "", env = process.env }: { mayWrite: boolean; voicesRead?: boolean; /** The moment this reader reads from (lib/private-exchange.ts). */ from?: string; env?: NodeJS.ProcessEnv },
): EpisodeCompanionView {
  let dir: string | null = null
  try {
    dir = resolveEpisodeDir(episode, { root: chronicleRoot() }).dir
  } catch {
    dir = null
  }
  const hosts = ownHosts(env)
  const replies: CompanionReply[] = readCompanionReplies(companionRepliesDir(env), episode).map((reply) =>
    reply.related ? { ...reply, related: reply.related.map((card) => ({ ...card, href: localHref(card.href, hosts) })) } : reply,
  )
  const thread = buildCompanionThread({
    takes: mayWrite && dir ? readCompanionTakes(dir) : [],
    replies,
    voices,
    marks: (dir ? readCompanionMarks(dir) : []).filter((mark) => readFrom(from, mark.at)),
  })
  if (from) thread.turns = thread.turns.filter((turn) => readFrom(from, turn.at) && !(turn.kind === "reply" && turn.take && !readFrom(from, takenAt(turn.take))))
  return {
    thread: mayWrite ? thread : forReaders(thread, voicesRead),
    forks: dir ? readCompanionForks(dir) : [],
    takesWithheld: !mayWrite,
  }
}

/**
 * What a reader who may not write is shown: the replies the seat voiced, as they were voiced.
 * That is what the voice ledger already made public. A reply never voiced stays with the phone
 * page, a session name is the operator's (lib/episodeSessions.ts), a thumb is William's ruling,
 * a take id names a recording, and a card leading off this Miadi can name a tailnet host. When
 * the ledger could not be read, which replies were voiced is unknown, so none is shown.
 * The marks stay, as the room's drawings show them; a mark lists only the voiced replies kept.
 */
function forReaders(thread: CompanionThread, voicesRead: boolean): CompanionThread {
  const turns: CompanionTurn[] = []
  const kept = new Set(
    thread.turns.filter((t) => t.kind === "reply" && voicesRead && t.audio.length > 0).map((t) => t.id),
  )
  for (const turn of thread.turns) {
    if (turn.kind === "mark") {
      turns.push({ ...turn, voiced: turn.voiced.filter((id) => kept.has(id)) })
      continue
    }
    if (turn.kind !== "reply" || !kept.has(turn.id)) continue
    const related = turn.related?.filter((card) => card.href.startsWith("/"))
    turns.push({
      kind: "reply",
      id: turn.id,
      take: null,
      text: turn.fromVoices ? turn.text : speakable(turn.text),
      seat: "",
      at: turn.at,
      persona: turn.persona,
      audio: turn.audio.map(({ session: _session, ...voice }) => voice),
      ...(related?.length ? { related } : {}),
      ...(turn.fromVoices ? { fromVoices: true } : {}),
      ...(turn.mark ? { mark: turn.mark } : {}),
    })
  }
  return {
    turns,
    takes: 0,
    replies: turns.filter((t) => t.kind === "reply").length,
    marks: thread.marks,
    markCounts: thread.markCounts,
    sessions: [],
  }
}

let tailnetName: { at: number; name: Promise<string | null> } | null = null
const RETRY_LOOKUP_MS = 60_000

function lookUpTailnetName(): Promise<string | null> {
  return new Promise((resolve) => {
    execFile("tailscale", ["status", "--json"], { timeout: 3000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) return resolve(null)
      try {
        const name = (JSON.parse(stdout) as { Self?: { DNSName?: string } }).Self?.DNSName?.replace(/\.$/, "")
        resolve(name || null)
      } catch {
        resolve(null)
      }
    })
  })
}

/** This machine's tailnet name, as the phone page's own ensure.sh finds it. A name is kept; a failed lookup is tried again after a minute. */
async function machineTailnetName(): Promise<string | null> {
  if (tailnetName) {
    const name = await tailnetName.name
    if (name || Date.now() - tailnetName.at < RETRY_LOOKUP_MS) return name
  }
  tailnetName = { at: Date.now(), name: lookUpTailnetName() }
  return tailnetName.name
}

/**
 * The companion's phone page for this episode, where a person records a take and hears
 * the reply: `MIADI_PHONE_CAPTURE_PAGE_URL`, else `https://<this machine's tailnet
 * name>:<MIADI_PHONE_CAPTURE_HTTPS_PORT or 8443>/`, the address `tailscale serve` gives it.
 */
export async function companionPhonePage(episode: string, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  let base = env.MIADI_PHONE_CAPTURE_PAGE_URL?.trim() || null
  if (!base) {
    const name = await machineTailnetName()
    if (name) base = `https://${name}:${env.MIADI_PHONE_CAPTURE_HTTPS_PORT?.trim() || "8443"}/`
  }
  if (!base) return null
  try {
    const url = new URL(base)
    url.searchParams.set("episode", episode)
    return url.toString()
  } catch {
    return null
  }
}

/**
 * Where a writer goes from the conversation: the phone page that records a take into this
 * episode, and the seat's pane in the cockpit (`/tide`), named as the handoff names it
 * (`seatSession` in lib/handoff.ts).
 */
export async function companionLinks(
  episode: string,
  number: number | undefined,
  thread: CompanionThread,
): Promise<{ label: string; href: string; external?: boolean }[]> {
  const links: { label: string; href: string; external?: boolean }[] = []
  const phone = await companionPhonePage(episode)
  if (phone) links.push({ label: "Record a take on the phone page", href: phone, external: true })
  const seat = COMPANION_SEATS[0] ?? "mia"
  const session = seatSession(number, thread, seat)
  if (session) {
    links.push({ label: `${seatLabel(seat)}'s seat in the cockpit`, href: `/tide?${new URLSearchParams({ mux: "tmux", session }).toString()}` })
  }
  return links
}
