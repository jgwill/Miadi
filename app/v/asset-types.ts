/**
 * What /v/asset may serve, and as what.
 *
 * The viewer's own allowlist (.html/.md) is what bounds a PAGE. This is the
 * companion list for everything a page loads: stylesheets, modules, audio,
 * video, captions, fonts, images. A published study like
 * `Mietta-miaco/astra-opening-2026-09-05/index.html` is not one file — it is
 * style.css, scene.mjs, three.module.js, timeline.json, audio/narration.mp3,
 * captions.vtt and render/mietta-opening.mp4 addressed relative to it. Served
 * without them it renders as unstyled text with dead buttons, which is exactly
 * what /v did until this existed.
 *
 * It is an ALLOWLIST, not a mime lookup with a fallback: an extension absent
 * here is refused with 415 rather than guessed at. Adding an entry widens what
 * is readable beneath every configured view root, so add one deliberately.
 */

export const ASSET_CONTENT_TYPES: Record<string, string> = {
  // documents
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".markdown": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".pdf": "application/pdf",
  // code and data a page loads
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".xml": "application/xml; charset=utf-8",
  // images
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".bmp": "image/bmp",
  // audio
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".opus": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  // video
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogv": "video/ogg",
  // captions and fonts
  ".vtt": "text/vtt",
  ".srt": "text/plain; charset=utf-8",
  ".ass": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
}

/** Media that a browser seeks inside, so a Range request is worth honouring. */
export function isSeekable(contentType: string): boolean {
  return contentType.startsWith("audio/") || contentType.startsWith("video/") || contentType === "application/pdf"
}

/** The /v/asset URL for an absolute file path. */
export function assetHref(filePath: string, key?: string | null): string {
  const prefix = key ? `/v/asset/_k/${encodeURIComponent(key)}/` : "/v/asset/"
  return prefix + filePath.split("/").filter(Boolean).map(encodeURIComponent).join("/")
}
