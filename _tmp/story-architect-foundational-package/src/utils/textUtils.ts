export const stripMarkdown = (markdown: string): string => {
  if (!markdown) return ""

  let output = markdown

  // Remove images
  output = output.replace(/!\[.*?\]$$.*?$$/g, "")
  // Remove links, keeping the text
  output = output.replace(/\[(.*?)\]$$.*?$$/g, "$1")
  // Remove code blocks
  output = output.replace(/```[\s\S]*?```/g, "")
  // Remove inline code
  output = output.replace(/`([^`]+)`/g, "$1")
  // Remove headers
  output = output.replace(/^#{1,6}\s+/gm, "")
  output = output.replace(/(\*\*|__|~~|\*|_)(.*?)\1/g, "$2")
  // Remove blockquotes
  output = output.replace(/^\s*>/gm, "")
  // Remove horizontal rules
  output = output.replace(/^\s*[-*_]{3,}\s*$/gm, "")
  // Remove list markers
  output = output.replace(/^\s*([*+-]|\d+\.)\s+/gm, "")
  // Collapse multiple newlines into a single space for better flow
  output = output.replace(/\n{2,}/g, " ")
  // Replace single newlines with a space
  output = output.replace(/\n/g, " ")

  return output.trim()
}

export const createFilename = (
  personaName: string,
  baseContent: string,
  extension: string,
  generationId: string,
): string => {
  let basename = ""

  if (!baseContent) {
    basename = "export"
  } else {
    // Take the first few words of the stripped text to create a basename.
    const strippedText = stripMarkdown(baseContent)
    basename = strippedText.split(/\s+/).slice(0, 6).join(" ")
  }

  // Sanitize the title for a filename
  const sanitizedBasename = basename
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // remove non-word characters except spaces and hyphens
    .replace(/\s+/g, "_") // replace spaces with underscores
    .replace(/_{2,}/g, "_") // replace multiple underscores with one
    .substring(0, 50) // truncate
    .replace(/_$/, "") // remove trailing underscore

  const finalBasename = sanitizedBasename || "export"

  // Extract persona name and make it lowercase for consistent naming
  const personaPrefix = personaName.toLowerCase().replace(/[^\w]/g, "")

  // Create final filename with persona prefix, basename, generation ID, and extension
  return `${personaPrefix}_${finalBasename}_${generationId}.${extension}`
}
