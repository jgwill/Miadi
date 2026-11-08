/**
 * An image a room text names by a path inside its episode, as the address the
 * files route serves it at (jgwill/Miadi#735).
 *
 * The room's texts (script, narration, segments, revision notes) sit at the
 * episode's root, so `images/still.png` is resolved from there. A URL with a
 * scheme, a root path, a fragment or a climb above the episode is left as
 * written.
 */

import type { Components } from "react-markdown"

export function episodeFileUrl(episode: string, relativePath: string): string {
  return `/api/chronicle/episodes/${encodeURIComponent(episode)}/files/${relativePath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`
}

export function episodeImageSrc(episode: string, src: string | undefined): string | undefined {
  if (!src || src.startsWith("#") || src.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(src)) return src
  const bare = src.split(/[?#]/, 1)[0] ?? ""
  let decoded = bare
  try {
    decoded = decodeURIComponent(bare)
  } catch {
    // A stray % stays as written.
  }
  const parts: string[] = []
  for (const segment of decoded.split("/")) {
    if (segment === "" || segment === ".") continue
    if (segment !== "..") parts.push(segment)
    else if (parts.length) parts.pop()
    else return src
  }
  return parts.length ? episodeFileUrl(episode, parts.join("/")) : src
}

/** The `img` override for a markdown reader of one episode's texts. */
export function episodeImageComponent(episode: string): NonNullable<Components["img"]> {
  return function EpisodeImage({ node: _node, src, alt, ...props }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} src={episodeImageSrc(episode, typeof src === "string" ? src : undefined)} alt={alt ?? ""} loading="lazy" decoding="async" />
  }
}
