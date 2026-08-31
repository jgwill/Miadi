export type VideoMeta = {
  videoId: string
  title: string | null
  channel: string | null
}

export function parseVideoId(url: string): string | null {
  const trimmed = url.trim()
  // Bare 11-char id
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed

  // Accept copied YouTube URLs with or without an explicit scheme.
  const normalized = /^(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(trimmed)
    ? `https://${trimmed}`
    : trimmed

  try {
    const u = new URL(normalized)
    const host = u.hostname.replace(/^www\./, "")
    if (host === "youtu.be") {
      return u.pathname.slice(1, 12) || null
    }
    if (host.endsWith("youtube.com")) {
      const v = u.searchParams.get("v")
      if (v) return v
      // /shorts/<id>, /embed/<id>, /live/<id>
      const m = u.pathname.match(/\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/)
      if (m) return m[1]
    }
  } catch {
    // not a URL
  }
  return null
}

export function canonicalUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`
}

/**
 * Canonical short form used when STORING a video URL, so every saved review
 * references the same URL shape: https://youtu.be/<id>
 */
export function shortUrl(videoId: string): string {
  return `https://youtu.be/${videoId}`
}

/**
 * Scans only the first `maxLines` lines of free text for the FIRST YouTube
 * video reference and returns its 11-char id. Intentionally shallow: a video
 * linked deeper in the review body (e.g. "see also" at the end) must not be
 * mistaken for the review's subject. Supports youtu.be, watch?v=, shorts,
 * embed, and live URLs, with or without a scheme/www.
 */
export function findVideoIdInText(text: string, maxLines = 5): string | null {
  const scope = text.split(/\r?\n/).slice(0, maxLines).join("\n")
  const re =
    /(?:https?:\/\/)?(?:www\.)?(?:youtu\.be\/([a-zA-Z0-9_-]{11})|youtube\.com\/(?:watch\?[^\s)]*\bv=([a-zA-Z0-9_-]{11})|(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})))/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(scope))) {
    const id = m[1] || m[2] || m[3]
    if (id) return id
  }
  return null
}

/**
 * Lightweight metadata via YouTube's public oEmbed endpoint. This is a plain
 * JSON endpoint that is NOT IP-blocked the way caption scraping is, so it works
 * from datacenter IPs. Returns null fields if it fails — Gemini can still infer
 * title/channel from the video itself.
 */
export async function fetchVideoMeta(videoId: string): Promise<VideoMeta | null> {
  if (!videoId) return null
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        canonicalUrl(videoId),
      )}&format=json`,
      { headers: { accept: "application/json" } },
    )
    if (!res.ok) return { videoId, title: null, channel: null }
    const json = (await res.json()) as { title?: string; author_name?: string }
    return {
      videoId,
      title: json.title?.trim() || null,
      channel: json.author_name?.trim() || null,
    }
  } catch (err) {
    console.log("[v0] oembed metadata fetch failed:", (err as Error).message)
    return { videoId, title: null, channel: null }
  }
}
