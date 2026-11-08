/**
 * A Page post spoken as a turn in a circle, read back from the turn's words.
 *
 * The drafting agent speaks the exact post in this form, so the ceremony room
 * can show it as the post will look instead of as raw text:
 *
 *   Page post · Guillaume Coder · https://www.facebook.com/Guillaumecoder/
 *   Version: v2
 *   Image: https://…/preparing-the-question.png
 *   Episode: https://…/chronicle/2026-09-27-episode-548-…
 *
 *   <the exact post text>
 *
 * After publishing it speaks the receipt:
 *
 *   Page post published · https://www.facebook.com/…/posts/…
 *   Version: v2
 *
 * Header lines are `Key: value` until the first blank line. Everything after
 * that line is the post text, unchanged.
 *
 * Ref: jgwill/Miadi#642
 */

export interface PagePost {
  kind: "proposal"
  page: string
  pageUrl?: string
  version?: string
  image?: string
  episode?: string
  text: string
}

export interface PagePostReceipt {
  kind: "published"
  permalink: string
  version?: string
}

const PROPOSAL = /^Page post\s*·\s*(.+?)(?:\s*·\s*(https?:\/\/\S+))?\s*$/
const RECEIPT = /^Page post published\s*·\s*(https?:\/\/\S+)\s*$/

function headers(lines: string[]): { fields: Record<string, string>; rest: number } {
  const fields: Record<string, string> = {}
  let i = 1
  for (; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === "") return { fields, rest: i + 1 }
    const m = /^([A-Za-z][A-Za-z ]*):\s*(.*)$/.exec(line)
    if (!m) break
    fields[m[1].trim().toLowerCase()] = m[2].trim()
  }
  return { fields, rest: i }
}

function httpUrl(value: string | undefined): string | undefined {
  return value && /^https?:\/\/\S+$/.test(value) ? value : undefined
}

/** The post or receipt a turn carries, or null for an ordinary turn. */
export function parsePagePost(said: string | undefined | null): PagePost | PagePostReceipt | null {
  if (!said) return null
  const lines = said.replace(/\r\n/g, "\n").split("\n")
  const first = lines[0].trim()
  const receipt = RECEIPT.exec(first)
  if (receipt) {
    const { fields } = headers(lines)
    return { kind: "published", permalink: receipt[1], ...(fields.version ? { version: fields.version } : {}) }
  }
  const proposal = PROPOSAL.exec(first)
  if (!proposal) return null
  const { fields, rest } = headers(lines)
  const text = lines.slice(rest).join("\n").trim()
  if (!text) return null
  return {
    kind: "proposal",
    page: proposal[1].trim(),
    ...(proposal[2] ? { pageUrl: proposal[2] } : {}),
    ...(fields.version ? { version: fields.version } : {}),
    ...(httpUrl(fields.image) ? { image: fields.image } : {}),
    ...(httpUrl(fields.episode) ? { episode: fields.episode } : {}),
    text,
  }
}

/**
 * The address to load a post's image from in this page. A Miadi file path
 * (`/v/asset/...`, `/api/chronicle/episodes/...`) is loaded from whichever
 * host shows the page: an image saved as https://<tailnet host>/v/asset/...
 * is blocked on the public front, where a public page may not load a
 * private-network address, and a visitor cannot reach that host at all
 * (jgwill/Miadi#712). Any other address is left as written.
 */
export function imageSrcHere(image: string): string {
  try {
    const url = new URL(image)
    if (url.pathname.startsWith("/v/asset/") || url.pathname.startsWith("/api/chronicle/episodes/")) {
      return url.pathname + url.search
    }
  } catch {
    // not an absolute URL: leave it to the browser
  }
  return image
}

/** Split post text into plain runs and links, so links can be rendered as anchors. */
export function linkRuns(text: string): { text: string; href?: string }[] {
  const runs: { text: string; href?: string }[] = []
  const re = /https?:\/\/[^\s<>"')]+[^\s<>"').,;:!?]/g
  let at = 0
  for (const m of text.matchAll(re)) {
    if (m.index! > at) runs.push({ text: text.slice(at, m.index) })
    runs.push({ text: m[0], href: m[0] })
    at = m.index! + m[0].length
  }
  if (at < text.length) runs.push({ text: text.slice(at) })
  return runs
}
