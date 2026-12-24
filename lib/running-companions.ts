/**
 * The companions that run in a place, and the way to each from there (jgwill/Miadi#1197): the ceremony's
 * page, the talking circle, the episode's room and the cockpit all read this one answer.
 *
 * Which conversations an episode holds, who listens in each and the address of each one's phone page are
 * phone-capture's to say (`GET /api/conversations`, `GET /api/handoff` on this host). What it cannot say is
 * that a companion is being started from the cockpit's door: its conversation is written at once, and its
 * listener arms about forty seconds later. In between it would read as away, so the session's age and the
 * listener's own heartbeat tell "starting" from "away".
 *
 * The phone page asks nobody to sign in, so an address leaves this module only through the door that asks
 * whether the reader may open a companion (`app/api/tide/companion/running/route.ts`).
 *
 * Server-only. Nothing here blocks: tmux is asked once for every session, not once for each.
 */

import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { promisify } from "node:util"
import { readRootCeremony } from "@miadi/companion-ui/node"
import { companionSessionName, seatLabel } from "@miadi/companion-ui/seat"
import { companionStateDir } from "@/app/chronicle/lib/companionPresence"
import { cockpitHref, phoneHref, phoneService, qrDataUrl, type HandoffTarget } from "@/app/chronicle/lib/handoff"
import { companionPaneHref } from "@/lib/companion-places"
import type { CompanionRunState, RunningCompanion } from "@/lib/running-companion-words"

const pExecFile = promisify(execFile)

/** How long tide may take to start a seat and arm its listener (`openCompanion`'s own limit). */
export const STARTING_MS = 7 * 60_000

interface ServiceConversation {
  path: string
  id?: string
  ceremony?: string
  at?: string
  people?: string[]
  companion?: { id?: string; name?: string }
  presence?: { state?: string; start?: string }
}

export interface EpisodeCompanions {
  companions: RunningCompanion[]
  /** False when phone-capture did not answer: what runs there is then unknown, not absent. */
  answered: boolean
}

export interface RunningDeps {
  env?: NodeJS.ProcessEnv
  now?: number
  /** This host's tmux sessions, each with the time it was created. */
  sessions?: () => Promise<ReadonlyMap<string, number>>
}

/** Every tmux session of this account with its creation time, in milliseconds. Empty when tmux does not run. */
export async function tmuxSessions(): Promise<ReadonlyMap<string, number>> {
  try {
    const { stdout } = await pExecFile(process.env.TIDE_TMUX_BIN?.trim() || "tmux", ["list-sessions", "-F", "#{session_created} #{session_name}"], { timeout: 1500 })
    return new Map(
      stdout.split("\n").flatMap((line): [string, number][] => {
        const found = /^(\d+) (.+)$/.exec(line)
        return found ? [[found[2]!, Number(found[1]) * 1000]] : []
      }),
    )
  } catch {
    return new Map()
  }
}

/** When the listener of a place last wrote its heartbeat, or null. The file is named as mia-listen names it. */
async function lastBeat(env: NodeJS.ProcessEnv, key: string): Promise<number | null> {
  try {
    const beat = JSON.parse(await readFile(path.join(companionStateDir(env), `${key}.listening.json`), "utf8")) as { at?: unknown }
    const at = Date.parse(String(beat.at))
    return Number.isNaN(at) ? null : at
  } catch {
    return null
  }
}

/** What is true of a companion now, from the service's word, its session and its last heartbeat. */
export function runState(said: { state?: string; start?: string } | undefined, session: { createdAt?: number; beatAt?: number | null; now: number }): CompanionRunState {
  switch (said?.state) {
    case "listening":
    case "answering":
    case "answered":
    case "waking":
      return said.state
  }
  if (said?.start === "starting") return "starting"
  const { createdAt, beatAt, now } = session
  const beaten = createdAt !== undefined && typeof beatAt === "number" && beatAt >= createdAt
  return createdAt !== undefined && !beaten && now - createdAt < STARTING_MS ? "starting" : "away"
}

/**
 * The companions of an episode: its own when one ever ran there, then each open conversation of its
 * ceremonies. `episode` is its folder and `dir` that folder on this host.
 */
export async function companionsOfEpisode(episode: string, number: number | undefined, dir: string, deps: RunningDeps = {}): Promise<EpisodeCompanions> {
  const env = deps.env ?? process.env
  const now = deps.now ?? Date.now()
  const [body, sessions] = await Promise.all([phoneService<{ conversations?: ServiceConversation[] }>(`/api/conversations?episode=${encodeURIComponent(episode)}`, env), (deps.sessions ?? tmuxSessions)()])
  if (!body || !Array.isArray(body.conversations)) return { companions: [], answered: false }
  const root = readRootCeremony(dir)
  const found = await Promise.all(
    body.conversations.map(async (one): Promise<RunningCompanion | null> => {
      const own = one.path === episode
      const seat = one.companion?.id ?? "mia"
      // As tide names a seat: the episode's own, or a further conversation's with its stamp.
      const session = number === undefined ? undefined : companionSessionName(own ? number : `${number}-${(one.id ?? "").split("-")[0]}`, seat)
      const createdAt = session ? sessions.get(session) : undefined
      const beatAt = createdAt === undefined ? null : await lastBeat(env, own ? episode : `${one.ceremony}.${one.id}`)
      const state = runState(one.presence, { createdAt, beatAt, now })
      // An episode nobody ever opened a companion in has none to show.
      if (own && state === "away" && createdAt === undefined && !root?.exchange) return null
      return {
        place: one.path,
        seat,
        name: one.companion?.name || seatLabel(seat),
        state,
        own,
        ...(one.ceremony ? { ceremony: one.ceremony } : own && root ? { ceremony: root.id } : {}),
        people: one.people ?? [],
        ...(one.at ? { at: one.at } : createdAt !== undefined ? { at: new Date(createdAt).toISOString() } : {}),
        ...(session ? { session } : {}),
        ...(createdAt !== undefined ? { paneHref: companionPaneHref({ session: session! })! } : {}),
        targets: [],
      }
    }),
  )
  return { companions: found.filter((one) => one !== null), answered: true }
}

/** The addresses and their QR codes, added last and only to the companions the reader is shown. */
export async function withTargets(companion: RunningCompanion, env: NodeJS.ProcessEnv = process.env): Promise<RunningCompanion> {
  const phone = await phoneHref(companion.place, env)
  const cockpit = companion.paneHref && companion.session ? cockpitHref(companion.session, env) : null
  const targets: HandoffTarget[] = []
  if (phone) targets.push({ key: "phone", label: "Phone page", hint: `Talk with ${companion.name} there. The device needs Tailscale.`, href: phone, qr: await qrDataUrl(phone) })
  if (cockpit) targets.push({ key: "cockpit", label: "Cockpit", hint: `${companion.name}'s session in the cockpit.${env.MIADI_TRUST_TAILNET_SERVICE?.trim() ? " The device needs Tailscale." : ""}`, href: cockpit, qr: await qrDataUrl(cockpit) })
  return { ...companion, targets }
}
