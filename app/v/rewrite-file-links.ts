/**
 * Rewrites file:// hrefs to /v/<path> viewer URLs.
 * file:///abs/path → /v/abs/path  (segments encoded, slashes preserved)
 */

function filePathToViewerUrl(filePath: string): string {
  const segments = filePath.split("/").filter(Boolean)
  return "/v/" + segments.map(encodeURIComponent).join("/")
}

export function fileHrefToViewerUrl(href: string): string | null {
  if (!href.startsWith("file://")) return null
  return filePathToViewerUrl(href.slice("file://".length))
}

/** Rewrites file:// hrefs in raw HTML to /v/<path> viewer links with target="_top". */
export function rewriteFileLinksInHtml(html: string): string {
  return html.replace(
    /<a(\s[^>]*?)href="file:\/\/([^"]*)"([^>]*?)>/gi,
    (_, before, filePath, after) => {
      const cleanBefore = before.replace(/\s+target="[^"]*"/gi, "")
      const cleanAfter = after.replace(/\s+target="[^"]*"/gi, "")
      return `<a${cleanBefore}href="${filePathToViewerUrl(filePath)}" target="_top"${cleanAfter}>`
    },
  )
}
