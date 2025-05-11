/**
 * Extracts a title from content based on its type and format
 */
export function extractTitle(content: any, key: string): string {
  // Default title based on the key
  let defaultTitle = key

  // If the key has a prefix, remove it for cleaner display
  if (key.includes(":")) {
    defaultTitle = key.split(":").slice(1).join(":")
  }

  // If content is null or undefined, return the default title
  if (content === null || content === undefined) {
    return defaultTitle
  }

  // Handle string content
  if (typeof content === "string") {
    // Try to extract a markdown heading
    const headingMatch = content.match(/^#\s+(.+)$/m) || content.match(/^(.+)\n=+$/m)
    if (headingMatch && headingMatch[1]) {
      return headingMatch[1].trim()
    }

    // If no heading, use the first line (if not too long)
    const firstLine = content.split("\n")[0].trim()
    if (firstLine && firstLine.length <= 100) {
      return firstLine
    }
  }

  // Handle object content
  if (typeof content === "object") {
    // Look for common title fields
    const titleFields = ["title", "name", "heading", "subject", "label"]
    for (const field of titleFields) {
      if (content[field] && typeof content[field] === "string") {
        return content[field]
      }
    }

    // Try to stringify the object for a preview
    try {
      const jsonString = JSON.stringify(content)
      if (jsonString.length <= 50) {
        return jsonString
      }
    } catch (e) {
      // Ignore stringify errors
    }
  }

  // If we couldn't extract a meaningful title, return the default
  return defaultTitle
}
