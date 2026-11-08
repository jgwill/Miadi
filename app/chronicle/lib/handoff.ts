/**
 * The handoff card's two targets for an episode: the seat's pane in the cockpit, and the
 * episode's phone page. Each is a link and a QR code, so a person can carry the conversation
 * from this screen to the phone, and back.
 *
 * The phone page's address is the plugin's. phone-capture knows its own tailnet address and
 * answers `GET /api/handoff` (claude/mia-episode-companion/phone-capture). The cockpit's
 * address is Miadi's own. The QR codes are drawn here, so the browser receives images.
 *
 * Server-only. Node 24 strips the types of this file; nothing is compiled.
 *
 *   node --test tests/chronicle-handoff.test.mjs
 */

import { execFileSync } from "node:child_process"
import QRCode from "qrcode"
import { COMPANION_SEATS, companionSessionName, seatLabel } from "@miadi/companion-ui/seat"
import type { CompanionThread } from "@miadi/companion-ui/thread"
import type { CompanionPresence } from "./companionPresence"

export type HandoffKey = "cockpit" | "phone"

export interface HandoffTarget {
  key: HandoffKey
  label: string
  /** What the phone opens, in one plain sentence. */
  hint: string
  href: string
  /** The QR code of `href`, as an SVG data URL. */
  qr: string
}

export interface HandoffView {
  targets: HandoffTarget[]
  /** A seat listens in this episode now. */
  live: boolean
}

const PHONE_CAPTURE_URL = "http://127.0.0.1:8771"
const PHONE_CAPTURE_TIMEOUT_MS = 1500

/** The cockpit as a phone reaches it: the tailnet name when there is one, else the public base. */
export function cockpitBase(env: NodeJS.ProcessEnv = process.env): string | null {
  const tailnet = env.MIADI_TRUST_TAILNET_SERVICE?.trim()
  if (tailnet) return `https://${tailnet}`
  const base = env.MIADI_URL_BASE?.trim().replace(/\/+$/, "")
  return base || null
}

/** The seat's pane in the cockpit, opened the way `/tide` opens it. */
export function cockpitHref(session: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const base = cockpitBase(env)
  if (!base) return null
  return `${base}/tide?${new URLSearchParams({ mux: "tmux", session }).toString()}`
}

/**
 * The episode's phone page, as the phone-capture service names it. Null when the service does
 * not answer, does not know the episode, or has no tailnet address to give.
 */
export async function phoneHref(episode: string, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const base = (env.MIADI_PHONE_CAPTURE_URL?.trim() || PHONE_CAPTURE_URL).replace(/\/+$/, "")
  try {
    const response = await fetch(`${base}/api/handoff?episode=${encodeURIComponent(episode)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(PHONE_CAPTURE_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const body = (await response.json()) as { phone?: { href?: unknown } | null }
    const href = body.phone?.href
    return typeof href === "string" && href.startsWith("https://") ? href : null
  } catch {
    return null
  }
}

/** True when this host's tmux runs a session named exactly `name`. */
export function tmuxSessionRuns(name: string): boolean {
  try {
    execFileSync("tmux", ["has-session", "-t", `=${name}`], { stdio: "ignore", timeout: 1500 })
    return true
  } catch {
    return false
  }
}

/**
 * The seat's session for an episode: the one tide opens for it (`episode-<n>-<seat>-companion`)
 * when that session runs, else the session that last replied here, else the one tide would
 * open. The last reply can come from another episode's seat that once worked here: Episode
 * 558's only voice was sent by episode-1-mia-companion on 2026-10-16, and the cockpit link
 * kept naming it after episode-558-mia-companion was opened (2026-10-30).
 */
export function seatSession(
  number: number | undefined,
  thread: Pick<CompanionThread, "sessions">,
  seat: string,
  runs: (name: string) => boolean = tmuxSessionRuns,
): string | undefined {
  const own = number !== undefined ? companionSessionName(number, seat) : undefined
  if (own && runs(own)) return own
  return thread.sessions.at(-1) ?? own
}

/** A QR code of `text` as an SVG data URL: dark modules on white, with the quiet zone scanners need. */
export async function qrDataUrl(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#111111", light: "#ffffff" },
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/**
 * The handoff for an episode, or null when neither target exists. The cockpit names the seat's
 * session as `seatSession` does, as the companion links do (lib/episodeCompanion.ts).
 */
export async function companionHandoff(
  episode: string,
  number: number | undefined,
  thread: CompanionThread,
  presence: CompanionPresence,
  env: NodeJS.ProcessEnv = process.env,
  runs: (name: string) => boolean = tmuxSessionRuns,
): Promise<HandoffView | null> {
  const seat = COMPANION_SEATS[0] ?? "mia"
  const session = seatSession(number, thread, seat, runs)
  const cockpit = session ? cockpitHref(session, env) : null
  const phone = await phoneHref(episode, env)
  const targets: HandoffTarget[] = []
  if (cockpit) {
    targets.push({ key: "cockpit", label: "Cockpit", hint: `${seatLabel(seat)}'s pane in the cockpit.`, href: cockpit, qr: await qrDataUrl(cockpit) })
  }
  if (phone) {
    targets.push({
      key: "phone",
      label: "Phone page",
      hint: `Record a take, or hear ${seatLabel(seat)}'s reply. The phone needs Tailscale.`,
      href: phone,
      qr: await qrDataUrl(phone),
    })
  }
  return targets.length > 0 ? { targets, live: presence !== "away" } : null
}
