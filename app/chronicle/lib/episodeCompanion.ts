/**
 * An episode's conversation with its companion seat, for the room's Companion card
 * and the conversation page (`/chronicle/<episode>/companion`).
 *
 * The takes are recordings under `captures/`, which the room keeps from a reader
 * who may not write there (`@miadi/episode-vessel` `OUTSIDE_THE_ROOM`, jgwill/Miadi#712),
 * so they are read only for a writer. The seat's replies are already public as the
 * voices the room used to list one by one; they are read for every reader, with the
 * reply records of the companion's phone page when this host has them.
 *
 * Server-only. `@miadi/companion-ui/node` reads the files.
 */

import { execFile } from "node:child_process"
import { buildCompanionThread, type CompanionReply, type CompanionThread, type CompanionVoice } from "@miadi/companion-ui/thread"
import { COMPANION_SEATS, companionSessionName, seatLabel } from "@miadi/companion-ui/seat"
import {
  companionRepliesDir,
  readCompanionForks,
  readCompanionReplies,
  readCompanionTakes,
  type CompanionFork,
} from "@miadi/companion-ui/node"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "./getManifest"

export interface EpisodeCompanionView {
  thread: CompanionThread
  forks: CompanionFork[]
  /** True when this reader is not shown the takes. */
  takesWithheld: boolean
}

/** Hosts that are this Miadi: a link to one of them opens as a path, so it works from any of them. */
function ownHosts(env: NodeJS.ProcessEnv): Set<string> {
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

export function readEpisodeCompanion(
  episode: string,
  voices: readonly CompanionVoice[],
  { mayWrite, env = process.env }: { mayWrite: boolean; env?: NodeJS.ProcessEnv },
): EpisodeCompanionView {
  let dir: string | null = null
  try {
    dir = resolveEpisodeDir(episode, { root: chronicleRoot() }).dir
  } catch {
    dir = null
  }
  const hosts = ownHosts(env)
  const replies: CompanionReply[] = readCompanionReplies(companionRepliesDir(env), episode).map((record) => {
    const reply = record.related ? { ...record, related: record.related.map((card) => ({ ...card, href: localHref(card.href, hosts) })) } : record
    if (mayWrite) return reply
    // A session's name is the operator's, not the public's (lib/episodeSessions.ts), and a thumb is
    // William's ruling on the seat's work: a reader who may not write gets the words and the cards.
    const { session: _session, feedback: _feedback, ...words } = reply
    return { ...words, seat: "" }
  })
  const heard = mayWrite ? voices : voices.map(({ session: _session, ...voice }) => voice)
  return {
    thread: buildCompanionThread({ takes: mayWrite && dir ? readCompanionTakes(dir) : [], replies, voices: heard }),
    forks: dir ? readCompanionForks(dir) : [],
    takesWithheld: !mayWrite,
  }
}

let tailnetName: Promise<string | null> | null = null

/** This machine's tailnet name, asked of tailscale once per process, as the phone page's own ensure.sh does. */
function machineTailnetName(): Promise<string | null> {
  tailnetName ??= new Promise((resolve) => {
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
  return tailnetName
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
 * episode, and the seat's pane in the cockpit (`/tide`), named by the session that last
 * replied, else by the session tide would open.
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
  const session = thread.sessions.at(-1) ?? (number !== undefined ? companionSessionName(number, seat) : undefined)
  if (session) {
    links.push({ label: `${seatLabel(seat)}'s seat in the cockpit`, href: `/tide?${new URLSearchParams({ mux: "tmux", session }).toString()}` })
  }
  return links
}
