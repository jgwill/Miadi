/**
 * The two places a companion's conversation can be carried to: its pane in the cockpit, and its
 * phone page. Each is a link and a QR code, so a person can carry the conversation from this
 * screen to the phone, and back. `lib/running-companions.ts` puts them on each companion that runs.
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
import { companionSessionName } from "@miadi/companion-ui/seat"
import type { CompanionThread } from "@miadi/companion-ui/thread"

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

const PHONE_CAPTURE_URL = "http://127.0.0.1:8771"
const PHONE_CAPTURE_TIMEOUT_MS = 1500
/** The page adds white around the image: with this margin it makes the four modules a scanner needs. */
const QR_MARGIN = 1
const QR_MODULE_PX = 4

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
  const body = await phoneService<{ phone?: { href?: unknown } | null }>(`/api/handoff?episode=${encodeURIComponent(episode)}`, env)
  const href = body?.phone?.href
  return typeof href === "string" && href.startsWith("https://") ? href : null
}

/** What the phone-capture service on this host answers to a GET, or null when it does not. */
export async function phoneService<T>(path: string, env: NodeJS.ProcessEnv = process.env): Promise<T | null> {
  const base = (env.MIADI_PHONE_CAPTURE_URL?.trim() || PHONE_CAPTURE_URL).replace(/\/+$/, "")
  try {
    const response = await fetch(`${base}${path}`, { cache: "no-store", signal: AbortSignal.timeout(PHONE_CAPTURE_TIMEOUT_MS) })
    return response.ok ? ((await response.json()) as T) : null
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

/**
 * A QR code of `text` as an SVG data URL: dark modules on white, with the quiet zone scanners need. A
 * conversation's address is about 160 characters, so the code keeps the lowest correction: on a screen nothing
 * is torn or stained. Each module is a whole number of pixels: at 3.65 a computer's screen of one pixel per point
 * drew them uneven, and a decoder could not read the code.
 */
export async function qrDataUrl(text: string): Promise<string> {
  const errorCorrectionLevel = "L"
  const side = QRCode.create(text, { errorCorrectionLevel }).modules.size + 2 * QR_MARGIN
  const svg = await QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel,
    margin: QR_MARGIN,
    width: side * QR_MODULE_PX,
    color: { dark: "#111111", light: "#ffffff" },
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
